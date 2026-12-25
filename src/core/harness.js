/**
 * src/core/harness.js — window.__harness 계측 인터페이스.
 *
 * HARNESS.md §2 계약 5종(ready/setShot/stepFrames/getStats/resetState) +
 * CONTRACT-NOTES B2의 확장(setInput/runScript/getPlayerState/getBootMs/
 * getInvariants/getErrors).
 *
 * fixed 모드: 페이지는 자체 프레임 루프를 돌리지 않는다. stepFrames()만이
 * 시간을 전진시킨다 — 부팅 소요 시간과 무관하게 (frame → 상태) 매핑이
 * 고정되므로 캡처가 비트 동일해진다 (참조 레포의 lockstep 기법).
 */

import { clock, FIXED_DT, PHYSICS_DT } from './clock.js';
import { resetAllStreams } from './rng.js';
import { bus } from './events.js';
import { markSimWindow, simWindowCalls, mathRandomStats } from './determinism.js';

const PHYS_STEPS_PER_FRAME = Math.round(FIXED_DT / PHYSICS_DT); // = 2

export function installHarness(ctx) {
  const {
    renderer, scene, camera, player, input, physics, world,
    stats, shotsByName, applyShot, applyDefaultView, readyPromise, mode,
    fire, viewmodel, hanji, fx, viewmodelAuditHook, albedoAuditHook, pipeline, opacityApplier,
    hanjiPanes, tagMaskHook, audio, actors = null,
  } = ctx;

  /**
   * C2 §8: overdraw_estimate 확장 성분 — 안개 풀스크린 패스(상수 1.0) +
   * HANJI 반투과 판의 화면 투영 면적 합. 판은 4모서리를 투영해 신발끈 공식
   * 면적(뷰포트 클램프 근사)으로 계산한다. CPU 산출·GPU 무관 (P2B §7 계보).
   * 합성 고부하 기준선(PATCH-004-C: 504/1512/3528 → 0.26/0.80/1.86)과
   * 대조해 편입 후 수치의 타당성을 판정한다.
   */
  const _pc = [new (camera.position.constructor)(), new (camera.position.constructor)(),
               new (camera.position.constructor)(), new (camera.position.constructor)()];
  function overdrawExtras(w, h) {
    let extra = 0;
    // 안개 풀스크린 패스 — 파이프라인은 밀도와 무관하게 무조건 실행한다 (밀도 0도 셰이더 경로는 동일).
    // 밀도 조건부 가산은 fog=0 샷의 오버드로우를 1.0 과소보고했다 (C2 검토)
    if (pipeline.sky) extra += 1.0;
    if (hanjiPanes) {
      let area = 0;
      for (const mesh of hanjiPanes.values()) {
        if (!mesh.visible) continue;
        const { width, height } = mesh.geometry.parameters;
        const hw = width / 2, hh = height / 2;
        _pc[0].set(-hw, -hh, 0); _pc[1].set(hw, -hh, 0); _pc[2].set(hw, hh, 0); _pc[3].set(-hw, hh, 0);
        // 근평면 처리는 보수적으로: 4모서리 전부 카메라 뒤/근평면 앞이면 0, 일부만이면
        // 투영이 무의미하므로 전화면(+1.0)으로 과대 계상한다 — 과소보고 금지 (C2 검토).
        let behind = 0;
        for (const p of _pc) {
          p.applyMatrix4(mesh.matrixWorld).project(camera);
          if (p.z > 1 || p.z < -1) { behind++; continue; }
          p.x = Math.min(1, Math.max(-1, p.x)) * w * 0.5;
          p.y = Math.min(1, Math.max(-1, p.y)) * h * 0.5;
        }
        if (behind === 4) continue;
        if (behind > 0) { area += w * h; continue; }
        let a2 = 0;
        for (let i = 0; i < 4; i++) {
          const p = _pc[i], q = _pc[(i + 1) % 4];
          a2 += p.x * q.y - q.x * p.y;
        }
        area += Math.abs(a2) / 2;
      }
      extra += area / (w * h);
    }
    return extra;
  }

  /** 탄도 히트 로그 (링 64) — 스크립트가 의도한 표면을 실제로 맞히는지의 계측 근거 (C2 검토) */
  const hitLog = [];
  let hitCounts = {}; // 표면별 누적 (resetState로 비움) — 스크립트 시나리오 유효성 판정용
  bus.on('ballistic:hit', (e) => {
    hitLog.push({ frame: clock.frame, surfaceType: e.surfaceType, worldPos: e.worldPos.map((v) => +v.toFixed(2)) });
    if (hitLog.length > 64) hitLog.shift();
    hitCounts[e.surfaceType] = (hitCounts[e.surfaceType] ?? 0) + 1;
  });

  const errors = [];
  addEventListener('error', (e) => errors.push(`[error] ${e.message}`));
  addEventListener('unhandledrejection', (e) => errors.push(`[rejection] ${e.reason?.message ?? e.reason}`));

  const state = {
    cameraOverride: false,
    script: null, // { segments, index, segEnd, resolve }
    /** stepFrames 진행 중 재진입 가드 (감사 A2) */
    busy: false,
    /** setShot 이후 진행된 프레임 수 — atFrame 지연 액션의 기준 (P2B §4) */
    shotFrame: 0,
    /** atFrame 지정 샷 액션 대기열 */
    pendingActions: [],
    /** 비계약 표식 — 합성 부하 주입 시 설정, getStats 출력에 박힘. resetState로 해제 */
    testOverride: null,
    /** renderTagMask 진행 중 — 이 구간의 프로그램 컴파일은 compileLog 에 tagMask 로 표식 (PATCH-007-C) */
    tagMask: false,
  };

  /** P4B 신규 API 공통 가드(설계서 §10-1): fixed 모드 전용 · stepFrames 진행 중 호출 금지 */
  function requireFixedIdle(name) {
    if (mode !== 'fixed') throw new Error(`${name} requires fixed mode`);
    if (state.busy) throw new Error(`${name} called while stepFrames in progress`);
  }

  /** 샷 액션 실행 — 즉시(applyShot)·지연(stepFrames) 공용 (P2B) */
  function runShotAction(act) {
    if (act.type !== 'fire') throw new Error(`unknown shot action: ${act.type}`);
    fire.switchTo(act.weapon);
    for (let i = 0; i < (act.rounds ?? 1); i++) fire.fire(act.eye);
  }

  /** 물리 1서브스텝 — fixed(stepSim)·realtime(메인 루프) 공용 배선 (P2A) */
  function simSubstep() {
    const sw = input.consumeWeaponSwitch();
    if (sw) fire.switchTo(sw);
    player.moveSpeedMul = fire.current.adsMoveMul; // ADS 기동성 페널티 주입
    if (!actors?.playerHeld) {
      player.update(PHYSICS_DT);
      fire.update(PHYSICS_DT, input.state, player.fireEye);
    }
    actors?.step(PHYSICS_DT); // 룩 전용 싸움 (look/skirmish). 없으면 종전 그대로
    fx.update(PHYSICS_DT); // 파티클·예광·화염 수명 — 고정 스텝 (P2B §3-2)
    physics.step(PHYSICS_DT);
  }

  function stepSim() {
    for (let s = 0; s < PHYS_STEPS_PER_FRAME; s++) simSubstep();
  }

  function renderFrame(cpuStartMs = -1, sub = null) {
    if (!state.cameraOverride) {
      player.applyCamera(camera);
      // P2B §8 카메라 반동 — 렌더 오프셋 (조준 입력 상태를 오염시키지 않는다)
      camera.rotation.x += fire.camSpring.p;
      camera.rotation.y += fire.camSpring.py;
      actors?.view(camera);
    }
    viewmodel.update(fire.current); // 카메라 확정 후 포즈 갱신 (fixed·realtime 공용)
    fx.writeInstances(camera);      // 빌보드·스트릭 행렬 (P2B)
    const preRender = clock.wallNowMs();
    pipeline.render();              // C1: HDR→GTAO→TAA→MB→AgX (P3)
    const end = clock.wallNowMs();
    // §7 overdraw_estimate — CPU 산출, GPU 타이밍 무관
    const _vw = renderer.domElement.width, _vh = renderer.domElement.height;
    // C2 §8: fx(파티클·데칼) + 안개 풀스크린 + HANJI 반투과 화면 면적
    const od = fx.overdrawEstimate(camera, _vw, _vh) + overdrawExtras(_vw, _vh);
    stats.record(
      cpuStartMs >= 0 ? preRender - cpuStartMs : -1,
      cpuStartMs >= 0 ? end - preRender : -1,
      od,
      fx.particles.active,
      Math.min(fx.decals.cursor, fx.decals.capacity),
      pipeline.passStats.scenePass[0], // 단일 씬 패스 (게이트 지표 — P3 판정)
      pipeline.passStats.scenePass[1],
      sub ? sub.substeps : -1,          // realtime: 프레임당 물리 서브스텝 수·ms (CPU 지표 60fps 등가 정규화)
      sub ? sub.substepMs : -1,
      pipeline.sky ? pipeline.sky.applyLog.length : 0 // PATCH-007-D: 누적 지평선 판독(GPU 동기화) — 히치 귀속·플레이 중 0 판정
    );
  }

  /** realtime 루프가 매 프레임 호출 — 프로파일 스크립트 재생 */
  function scriptTick() {
    const sc = state.script;
    if (!sc) return;
    if (clock.time >= sc.segEnd) {
      sc.index++;
      if (sc.index >= sc.segments.length) {
        state.script = null;
        input.override({ forward: 0, right: 0, sprint: false, jump: false });
        sc.resolve();
        return;
      }
      const seg = sc.segments[sc.index];
      sc.segEnd = clock.time + seg.dur;
      if (seg.input) input.override(seg.input);
      if (seg.tag) stats.markEvent(seg.tag);
      if (seg.jumpPulse) input.override({ jump: true });
    }
    const seg = sc.segments[sc.index];
    if (seg && seg.yawRate) {
      input.override({ yaw: input.state.yaw + seg.yawRate * clock.dt });
    }
  }

  const harness = {
    ready: readyPromise,

    async setShot(name) {
      if (state.busy) throw new Error('setShot called while stepFrames in progress');
      const shot = shotsByName.get(name);
      if (!shot) throw new Error(`unknown shot: ${name}`);
      state.cameraOverride = true;
      state.shotFrame = 0;
      // atFrame 지정 액션은 지연 실행 (muzzle_interior — 캡처 프레임 정렬, P2B §4)
      state.pendingActions = (shot.actions ?? []).filter((a) => Number.isInteger(a.atFrame) && a.atFrame > 0);
      applyShot(shot, { runActions: true }); // 즉시 액션(atFrame 없음)은 여기서
      return { ok: true, shot: name };
    },

    async stepFrames(n) {
      if (mode !== 'fixed') throw new Error('stepFrames requires fixed mode (?mode=fixed)');
      // n<1 거부 (감사 A5): 0프레임이면 새 샷이 한 번도 렌더되지 않아
      // 프리웜 잔여 프레임이 샷 이름의 PNG로 저장된다 — 조용한 오캡처.
      if (!Number.isInteger(n) || n < 1) throw new Error(`stepFrames: n must be an integer >= 1 (got ${n})`);
      if (state.busy) throw new Error('stepFrames re-entered while stepping (감사 A2 가드)');
      state.busy = true;
      markSimWindow(true); // PATCH-004-B: 시뮬 창 내 Math.random 소비는 오류로 승격
      try {
        for (let i = 0; i < n; i++) {
          // atFrame 지연 액션 (P2B) — 프레임 진행 전 실행, 결정적
          if (state.pendingActions.length) {
            for (const act of state.pendingActions) {
              if (act.atFrame === state.shotFrame) runShotAction(act);
            }
            state.pendingActions = state.pendingActions.filter((a) => a.atFrame > state.shotFrame);
          }
          const t0 = clock.wallNowMs();
          clock.tickFixed();
          stepSim();
          renderFrame(t0);
          state.shotFrame++;
          if ((i & 31) === 31) await new Promise((r) => setTimeout(r, 0));
        }
      } finally {
        markSimWindow(false);
        state.busy = false;
      }
      if (simWindowCalls() > 0) {
        const msg = `[determinism] stepFrames 창 내 Math.random ${simWindowCalls()}회 — 시드 수열이라 결정적이나 미지 소비자 존재 (PATCH-004-B)`;
        errors.push(msg);
        console.error(msg); // 페이지 콘솔 수집기(g.errors)에도 도달 — getErrors 미조회 도구의 사각 제거
      }
      // 컴포지터가 마지막 프레임을 집도록 rAF 2회 양보 (스크린샷 안정화)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return { ok: true, frames: n, simTime: clock.time };
    },

    getStats() {
      const snap = stats.snapshot();
      // 비계약 상태 표식 — debugEmitParticles 등 합성 부하가 걸린 페이지의 통계는 계약 판정 무효
      if (state.testOverride) snap.testOverride = state.testOverride;
      return snap;
    },

    resetState() {
      if (state.busy) throw new Error('resetState called while stepFrames in progress');
      clock.resetSimTime();
      resetAllStreams();
      input.reset();
      player.reset();
      physics.pruneRuntimeBodies(); // 런타임 스폰 강체 제거 (감사 A1)
      world.resetDynamic();
      fire.reset();                 // 무기 상태·탄약·계수 (P2A §7)
      hanji.reset();                // 구멍 목록·찢어짐 — 복원 이벤트 재발행
      opacityApplier?.restoreAll(); // 이벤트를 놓친 판(프로브가 유니폼을 직접 만진 경우 등)까지 부팅 상태로
      fx.reset();                   // 이월 마커 방지
      actors?.reset();
      audio?.reset();               // P4A: 울리는 소리 정지 · 중복 억제 · 공간 재측정 (P4-BRIEF −1-B 3)
      pipeline.reset();             // TAA 히스토리·이전 VP 무효화 (P3 C1) + 노출 잠금·testOverride 층 해제·스냅 (P4B §9-5)
      viewmodel.setVisible(mode === 'realtime');
      bus.resetToBoot();            // 부팅 이후 추가된 구독 해제 (감사 A4)
      stats.reset();
      state.cameraOverride = false;
      state.script = null;
      state.shotFrame = 0;
      state.pendingActions = [];
      state.testOverride = pipeline.debugDrift ? 'debugDrift — 지터 드리프트 주입, harnesstest 전용, 계약 판정 무효' : null;
      hitLog.length = 0;
      hitCounts = {};
      applyDefaultView();
      return { ok: true };
    },

    /* ------------------------- 확장 (CONTRACT-NOTES B2) ------------------ */

    setInput(partial) {
      input.override(partial);
      return input.state;
    },

    /** realtime 전용 — 세그먼트 스크립트 재생. 완료 시 resolve */
    runScript(segments) {
      if (mode !== 'realtime') return Promise.reject(new Error('runScript requires realtime mode'));
      return new Promise((resolve) => {
        state.script = {
          segments,
          index: -1,
          segEnd: -Infinity,
          resolve,
        };
      });
    },

    getPlayerState() {
      return player.eyeState;
    },

    getBootMs() {
      return clock.bootMs;
    },

    /** playtest 불변식: 유한성 / 침투 깊이 / 강체 상태 */
    getInvariants() {
      const c = player.controller;
      const p = c.position;
      const finitePlayer = Number.isFinite(p.x + p.y + p.z + c.velocity.x + c.velocity.y + c.velocity.z);
      // 현재 캡슐의 최대 침투 깊이 재계산
      let maxPen = 0;
      const n = physics.static.overlapCapsule(
        p.x, c.p0y, p.z, p.x, c.p1y, p.z, c.radius, c.mask, 0
      );
      for (let i = 0; i < n; i++) {
        if (physics.static.contacts.depth[i] > maxPen) maxPen = physics.static.contacts.depth[i];
      }
      const bodies = physics.rigid.bodies.map((b) => ({
        id: b.id,
        pos: [b.position.x, b.position.y, b.position.z],
        speed: b.linearVelocity.length(),
        sleeping: b.sleeping,
        finite: Number.isFinite(b.position.x + b.position.y + b.position.z),
      }));
      return {
        player: player.eyeState,
        finitePlayer,
        penetrationDepth: maxPen,
        bodies,
        simTime: clock.time,
        frame: clock.frame,
        exposure: pipeline.exposure.contractCheck(), // P4B §9-3: 직전 프레임 그리기 값 대 노출 계약
      };
    },

    /** 탄도 히트 — recent: 최근 64 [{frame, surfaceType, worldPos}], bySurface: 표면별 누적. resetState로 비움 */
    getHitLog() {
      return { recent: hitLog.slice(), bySurface: { ...hitCounts } };
    },

    getErrors() {
      return errors.slice();
    },

    /** PATCH-004-B 트랩 상태 — 장착 여부·총 호출 수 (툴 검증용) */
    getDeterminism() {
      return mathRandomStats();
    },

    /**
     * 컴파일된 프로그램 목록 — "플레이 중 컴파일 0" 위반 시 범인 특정용.
     * cacheKey는 defines 나열이라 길다: 해시 + 식별 define 몇 개만 추린다.
     */
    getProgramList() {
      const progs = renderer.info.programs ?? [];
      return progs.map((p) => {
        const key = String(p.cacheKey ?? '');
        let h = 0x811c9dc5;
        for (let i = 0; i < key.length; i++) { h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0; }
        const tags = ['USE_ENVMAP', 'USE_SHADOWMAP', 'USE_FOG', 'TRANSPARENT', 'ALPHATEST', 'USE_INSTANCING',
          'DEPTH_PACKING', 'USE_EMISSIVE', 'DOUBLE_SIDED', 'CSM_CASCADES'].filter((t) => key.includes(t));
        return { name: p.name, usedTimes: p.usedTimes, keyHash: h.toString(16), tags };
      });
    },

    /**
     * PATCH-004-C 합성 고부하 — 파티클 n개 강제 방출 (overdraw_estimate 반응성
     * 검증 전용). 시드 스트림 기반 emit이라 결정적. 계약 캡처에 쓰지 마라.
     */
    debugEmitParticles(profileKey, n, x, y, z) {
      if (mode !== 'fixed') throw new Error('debugEmitParticles requires fixed mode');
      if (state.busy) throw new Error('debugEmitParticles called while stepFrames in progress');
      state.testOverride = `debugEmitParticles(${profileKey}×${n}) — 합성 고부하, 계약 판정 무효`;
      for (let i = 0; i < n; i++) {
        fx.particles.emit(profileKey, x, y, z, 0, 1, 0);
      }
      return fx.particles.active;
    },

    /** C4 노출 상태 — {ev100, evTarget, avgLum, ec, exposure} 직전 프레임 적응 1×1 판독 (계측 전용, 동기 readback) */
    getExposure() {
      return pipeline.exposure.read();
    },

    /**
     * P4B §9-3 노출 계약 일치 검사 — {ok, version, status, hash, overrideActive, measurement, drawnFrames, drawn, mismatches}.
     * 직전 프레임의 **그리기 시점 값**(미터 드로우 유니폼, 블룸·출력 드로우의 ec)과 컴파일 대상 셰이더 문자열을 계약과 대조한다.
     * testOverride 층이 활성이면 ok=false. 해시는 노드에서 같은 계약 파일로 다시 계산해 대조한다(playtest).
     */
    getExposureContract() {
      requireFixedIdle('getExposureContract');
      return pipeline.exposure.contractCheck();
    },

    /**
     * P4B §9-5 측정용 노출 잠금 — 다음 프레임부터 적응 EV100 을 ev 로 고정한다(ADAPT 유니폼, 프로그램 수 불변).
     * 계약 위반이 아니라 측정 상태다: 잠근 도구는 반환된 measurement 를 출력에 남긴다(PATCH-015-E). resetState 가 푼다.
     */
    lockExposure(ev) {
      requireFixedIdle('lockExposure');
      pipeline.exposure.lock(ev);
      return { ok: true, measurement: { exposure: 'locked', ev100: ev } };
    },

    unlockExposure() {
      requireFixedIdle('unlockExposure');
      pipeline.exposure.unlock();
      return { ok: true, measurement: { exposure: 'adaptive' } };
    },

    /**
     * P4B §9-5 노출 testOverride 층 — 유니폼 계약 키(evMin·evMax·kneeSlope·rateUp·rateDown·ec·centerWeight)의 부분 덮어쓰기.
     * exposureprobe 후보 실측 전용. contractCheck 가 일부러 잡고(ok=false), getStats 에 표식이 박힌다. resetState 가 해제한다.
     */
    debugExposureOverride(partial) {
      requireFixedIdle('debugExposureOverride');
      const applied = pipeline.exposure.setTestOverride(partial);
      state.testOverride = `debugExposureOverride(${JSON.stringify(applied)}) — 노출 계약 후보 층, 계약 판정 무효`;
      return { ok: true, override: applied };
    },

    /**
     * 렌더 결정성 계측(C3 교정) — 직전 프레임의 HDR 씬 RT(HalfFloat) 전체를 동기 판독해 해시한다.
     * 8비트 출력 픽셀 게이트는 서브LSB 변동을 90프레임에 1픽셀꼴로만 드러냈다(hanji_silhouette 실측);
     * HDR 버퍼 해시는 매 렌더의 변동을 그대로 잡는다. rendervariance.mjs 전용(동기 readback, 프레임 경로 금지).
     */
    getSceneHash(rtName = 'sceneRT') {
      // C4: 'mbRT'(안개·TAA·모션블러 후 HDR)도 허용 — 포스트 체인의 결정성까지 같은 게이트로 본다
      if (rtName !== 'sceneRT' && rtName !== 'mbRT') throw new Error(`getSceneHash: unknown rt ${rtName}`);
      const rt = pipeline[rtName];
      const w = rt.width, h = rt.height;
      const buf = new Uint16Array(w * h * 4);
      renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
      let a = 2166136261, b = 0;
      for (let k = 0; k < buf.length; k++) { a ^= buf[k]; a = Math.imul(a, 16777619) >>> 0; b = (b + buf[k]) >>> 0; }
      return { hash: `${a.toString(16)}:${b.toString(16)}`, width: w, height: h };
    },

    /** rendervariance 음성 테스트 전용 — 리셋 무관 지터 드리프트 주입 (파이프라인 결함 주입, 계약 판정 무효) */
    debugDrift(on) {
      if (mode !== 'fixed') throw new Error('debugDrift requires fixed mode');
      pipeline.debugDrift = !!on;
      if (on) state.testOverride = 'debugDrift — 지터 드리프트 주입, harnesstest 전용, 계약 판정 무효';
      return { ok: true, drift: !!on };
    },

    /**
     * PATCH-007-C 자발광·일시광 태그 마스크 — 직전 렌더 프레임과 같은 카메라·지터로 태그 오브젝트(render/tagmask.js 규칙)의
     * 가시 픽셀을 1로 그려 비트 패킹(행 우선, 좌상단 원점) base64 로 돌려준다. 캡처·getStats **뒤**에 호출한다 —
     * 오버라이드 재질 컴파일이 캡처 프레임 통계·"플레이 중 컴파일 0" 판정에 섞이지 않게 (컴파일 로그에 tagMask 표식).
     */
    renderTagMask() {
      if (mode !== 'fixed') throw new Error('renderTagMask requires fixed mode');
      if (state.busy) throw new Error('renderTagMask called while stepFrames in progress');
      if (!tagMaskHook) throw new Error('renderTagMask: tagMask hook not wired');
      state.tagMask = true;
      try { return tagMaskHook(); } finally { state.tagMask = false; }
    },

    /** 직전 프레임 패스별 [콜, 삼각형] 분해 — P3 지표 판정의 실측 근거 */
    getPassStats() {
      return JSON.parse(JSON.stringify(pipeline.passStats));
    },

    /**
     * tris_scene — 씬그래프 순회 산출 (P1.5-BRIEF §0 정정).
     * 렌더러 통계가 아니다. InstancedMesh는 count × 지오메트리 삼각형으로 전개.
     * visible=false 콜라이더(창호지 0.3mm 박스 등)도 씬 복잡도이므로 포함하되
     * 분리 보고한다.
     */
    getSceneTriangles(detail = false) {
      let total = 0;
      let invisible = 0;
      const byName = [];
      const invisibleByName = []; // §9 지오메트리 동결 감사용 — 비가시 전수 목록
      // [PATCH-006-G] 구성 분해: world(월드 킷·레벨 = §9 동결 검증 대상) / viewmodel / fx / sky / other. 감사·테스트 전용 지오메트리
      // (userData.auditOnly)는 총계에서 제외한다 — 동결 수치가 측정 문맥에 따라 흔들리지 않도록 정의를 고정.
      const groups = { world: 0, viewmodel: 0, fx: 0, sky: 0, other: 0 };
      const groupOf = (o) => {
        for (let a = o; a; a = a.parent) { if (a.userData?.auditOnly) return 'audit'; if (a === world.group) return 'world'; }
        const nm = o.name || '';
        if (nm.startsWith('vm_')) return 'viewmodel';
        if (nm.startsWith('fx_')) return 'fx';
        if (nm === 'sky_dome') return 'sky';
        return 'other';
      };
      scene.traverse((o) => {
        if (!o.isMesh && !o.isInstancedMesh) return;
        const g = o.geometry;
        if (!g?.attributes?.position) return;
        const grp = groupOf(o);
        if (grp === 'audit') return; // 감사 카드·리그 — 씬 복잡도가 아니다
        const triPer = (g.index ? g.index.count : g.attributes.position.count) / 3;
        const n = o.isInstancedMesh ? o.count : 1;
        const t = triPer * n;
        total += t;
        groups[grp] += t;
        if (!o.visible) {
          invisible += t;
          if (detail) invisibleByName.push({ name: o.name || o.type, tris: Math.round(t), instances: n });
        }
        if (t > 5000) byName.push({ name: o.name || o.type, tris: Math.round(t) });
      });
      byName.sort((a, b) => b.tris - a.tris);
      const out = { total: Math.round(total), invisibleColliders: Math.round(invisible), top: byName.slice(0, 12),
        byGroup: Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, Math.round(v)])) };
      if (detail) out.invisibleByName = invisibleByName.sort((a, b) => b.tris - a.tris);
      return out;
    },

    /* ------------------------------- P2A 확장 ------------------------- */

    /** 무기·사격 계수·HANJI 상태 스냅샷 (playtest 소비) */
    /**
     * 창호지 판별 유니폼 전수 검사 — 부팅 가드와 같은 함수를 다시 돌린다.
     * harnesstest 음성 훅(baseline --test-hanji-unsync)이 판 하나를 기본값으로 되돌린 뒤 호출한다.
     */
    checkHanjiUniforms() {
      return opacityApplier.assertSynced(scene);
    },

    getWeaponState() {
      return { ...fire.snapshot(), hanji: hanji.snapshot() };
    },

    /**
     * [R4] 지정 원점에서 1발 격발 (테스트 훅 — playtest 데칼 클립 검사).
     * 플레이어 조준으로는 24 mm 창살의 **가장자리**를 맞힐 수 없어서 원점·방향을 직접 준다.
     * 시드 RNG 경로는 그대로라 결정적이다.
     */
    debugFire({ pos, yaw, pitch }) {
      if (mode !== 'fixed') throw new Error('debugFire requires fixed mode');
      if (state.busy) throw new Error('debugFire called while stepFrames in progress');
      fire.fire({ pos, yaw, pitch });
      return fire.snapshot().counters;
    },

    /** [R4] 이름이 접두사로 시작하는 오브젝트 표시/숨김 (테스트 훅 — 층 분리 촬영). 바뀐 개수 반환 */
    debugSetVisible(namePrefix, visible) {
      let n = 0;
      pipeline.scene.traverse((o) => {
        if (o.name && o.name.startsWith(namePrefix)) { o.visible = visible; n++; }
      });
      return n;
    },

    /**
     * [R4] 노출 적응 동결 (테스트 훅). 층을 껐다 켜며 비교하는 검사는 노출이 움직이면 전 화면이
     * 바뀌어 "무엇이 달라졌나"를 못 잰다 — PATCH-015/016 에서 같은 오염을 이미 겪었다.
     * [P4B §9-5] 종전 구현(render 를 no-op 으로 갈아끼움)은 resetState 로도 풀리지 않고 표식도 없었다 —
     * 지금은 현재 적응 EV100 원값(Float32 그대로 = 같은 비트)으로 lock 을 걸고 표식을 남긴다. resetState 가 푼다.
     * 반환값은 얼린 시점의 노출 상태 + measurement.
     */
    debugFreezeExposure() {
      requireFixedIdle('debugFreezeExposure');
      const ev = pipeline.exposure.readRawEv();
      pipeline.exposure.lock(ev);
      state.testOverride = `debugFreezeExposure(ev100=${ev}) — 노출 잠금 테스트 훅, 계약 판정 무효`;
      return { ...pipeline.exposure.read(), measurement: { exposure: 'locked', ev100: ev } };
    },

    /** [R4] 카메라를 from 에 두고 at 을 본다 (테스트 훅 — 근접 검사용 시점 고정) */
    debugCamera({ from, at }) {
      state.cameraOverride = true;
      pipeline.camera.position.set(from[0], from[1], from[2]);
      pipeline.camera.lookAt(at[0], at[1], at[2]);
      pipeline.camera.updateMatrixWorld(true);
      return { from, at };
    },

    /** [R4] 테스트 훅 — 탄흔마다 쿼드 반폭·클립 상자 반폭·실제 절단 여부 (playtest decal_within_member) */
    debugDecalClipReport() {
      return fx.decals.debugDecalClipReport();
    },

    /** [R4] 테스트 훅 — 기준점에서 먼 탄흔을 접는다 (판정 대상만 남기기). {kept, trimmed} */
    debugTrimDecals(fromXyz, maxDist) {
      return fx.decals.debugTrimDecals(fromXyz, maxDist);
    },

    /** [R4] 음성 훅 — 탄흔 데칼의 부재 클립 해제(수정 전 상태). 판정 무효 표기 */
    debugDecalNoClip() {
      state.testOverride = 'debugDecalNoClip(데칼 부재 클립 해제) — harnesstest 전용, 계약 판정 무효';
      fx.decals.debugDisableClip();
      return true;
    },

    /** [R4] 오브젝트 월드 포즈 — {center, size} (테스트 훅: 조준점 계산). 없으면 null */
    debugObjectPose(name) {
      const o = pipeline.scene.getObjectByName(name);
      if (!o) return null;
      o.updateWorldMatrix(true, false);
      const gp = o.geometry?.parameters ?? null;
      const c = o.localToWorld(new (o.position.constructor)(0, 0, 0));
      return { center: [c.x, c.y, c.z], size: gp ? [gp.width ?? 0, gp.height ?? 0, gp.depth ?? 0] : null };
    },

    /** FX 풀 상태 스냅샷 (P2B — playtest 복원 검증·디버그) */
    getFxState() {
      return fx.snapshot();
    },

    /** 무기 교체 (playtest·디버그) */
    setWeapon(id) {
      fire.switchTo(id);
      return fire.currentId;
    },

    /**
     * albedoaudit 카드 리그 설치 (P3 §5 — 감사 전용 렌더 상태로 전환).
     * scaleAlbedo≠1은 음성 테스트 전용이며 출력에 testOverride가 박힌다.
     */
    albedoAuditSetup({ scaleAlbedo = 1 } = {}) {
      if (state.busy) throw new Error('albedoAuditSetup called while stepFrames in progress');
      state.cameraOverride = true;
      return albedoAuditHook({ scaleAlbedo });
    },

    /**
     * viewmodelaudit 카드 리그 설치 (테스트 훅 — P1.5-4 규칙).
     * boost≠1은 음성 테스트 전용이며 출력에 testOverride가 박힌다.
     */
    viewmodelAuditSetup({ boost = 1 } = {}) {
      if (state.busy) throw new Error('viewmodelAuditSetup called while stepFrames in progress');
      state.cameraOverride = true; // 카드 투영을 플레이어 카메라가 덮지 않게
      const rig = viewmodelAuditHook({ boost });
      return {
        rects: rig.rects,
        boost,
        ...(boost !== 1
          ? { testOverride: `boost=${boost} — harnesstest 전용, 계약 판정 무효` }
          : {}),
      };
    },

    /* 내부 배선 (main.js 전용) */
    _internal: { state, stepSim, simSubstep, renderFrame, scriptTick, pipeline, hanji, opacityApplier, fire, hanjiOccluders: ctx.hanjiOccluders ?? null, audio: audio ?? null }, // pipeline·hanji·hanjiOccluders: 프로브 전용 (A/B 계측·음성 훅)
  };

  /**
   * 프로그램 생성 훅 — "플레이 중 컴파일 0" 위반의 범인 특정 (C2 실측: profile
   * run 2에서 1건이 게임플레이 조건부로 발생, 사후 목록 diff로는 원인 불명).
   * three WebGLPrograms.acquireProgram이 renderer.info.programs.push(program)를
   * 호출하므로 push를 감싸 생성 시점의 이름·define 태그·프레임·스택을 남긴다.
   * 픽셀·순열 무영향 (기록만). 부팅 중 생성분은 frame=-1로 구분한다.
   */
  const compileLog = [];
  {
    const progs = renderer.info.programs;
    const origPush = progs.push.bind(progs);
    progs.push = (p) => {
      const key = String(p?.cacheKey ?? '');
      compileLog.push({
        name: p?.name ?? '?',
        tags: ['USE_ENVMAP', 'USE_SHADOWMAP', 'TRANSPARENT', 'ALPHATEST', 'USE_INSTANCING',
          'DEPTH_PACKING', 'DOUBLE_SIDED', 'FLIP_SIDED', 'USE_UV', 'USE_NORMALMAP', 'USE_MAP',
          'USE_EMISSIVEMAP', 'USE_ROUGHNESSMAP', 'USE_METALNESSMAP', 'SKINNING', 'USE_MORPHTARGETS']
          .filter((t) => key.includes(t)),
        frame: clock.bootMs ? clock.frame : -1,
        shotFrame: state.shotFrame,
        ...(state.tagMask ? { tagMask: true } : {}), // 캡처 뒤 마스크 렌더의 오버라이드 재질 — 플레이 중 컴파일이 아니다
        stack: (new Error().stack ?? '').split('\n').slice(2, 9).map((s) => s.trim()).join(' | '),
      });
      return origPush(p);
    };
  }
  harness.getCompileLog = () => compileLog.map((e) => ({ ...e }));

  window.__harness = harness;
  return harness;
}
