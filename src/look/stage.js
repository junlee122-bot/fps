/**
 * src/look/stage.js: 마당 시험의 무대 (look/trial1): 때(낮·밤)의 해와 안개, 소품, 등불과 불꽃, 바닥 반사.
 *
 * 전부 눈에만 보인다. 충돌체, 표면 태그, 관통 두께, 무기 수치는 만지지 않는다.
 */
import * as THREE from 'three';
import { buildProps } from './props.js';
import { buildFoliage } from './foliage.js';
import { applyGi, openIrradiance } from './gi.js';
import { placeGuards } from './guard.js';
import { placeChars } from './chars.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { placeModels } from './models.js';

const FLAME_VERT = /* glsl */`
  attribute vec3 aCenter; varying vec2 vUv; varying float vId;
  uniform vec2 uSize; uniform float uUp;
  void main() {
    vUv = uv; vId = aCenter.x * 1.7 + aCenter.z * 3.1;
    vec3 f = cameraPosition - aCenter; vec3 r = normalize(vec3(f.z, 0.0, -f.x) + vec3(1e-5, 0.0, 0.0));
    vec3 up = uUp > 0.5 ? vec3(0.0, 1.0, 0.0) : normalize(cross(f, r));
    vec3 p = aCenter + r * position.x * uSize.x + up * position.y * uSize.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const FLAME_FRAG = /* glsl */`
  varying vec2 vUv; varying float vId; uniform float uTime, uGain;
  float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fb(vec2 p) { return 0.55 * n(p) + 0.28 * n(p * 2.1 + 3.7) + 0.17 * n(p * 4.3 + 9.1); }
  void main() {
    vec2 q = vec2(vUv.x * 2.0 - 1.0, vUv.y); float t = uTime + vId;
    float w = (fb(vec2(q.x * 1.8 + vId, q.y * 2.2 - t * 1.9)) - 0.5) * 1.1 * smoothstep(0.05, 0.9, q.y);
    float x = q.x + w, lick = fb(vec2(x * 2.6 + vId * 2.0, q.y * 3.0 - t * 2.9));
    float body = 1.0 - abs(x) / max(0.62 * pow(1.0 - q.y, 0.65) * smoothstep(-0.05, 0.16, q.y), 1e-3);
    float k = clamp(body * 1.25 + (lick - 0.55) * 1.7 - q.y * 0.35, 0.0, 1.0);
    vec3 c = mix(vec3(0.75, 0.06, 0.005), vec3(1.0, 0.33, 0.04), smoothstep(0.05, 0.45, k)); c = mix(c, vec3(1.0, 0.78, 0.36), smoothstep(0.5, 1.0, k));
    gl_FragColor = vec4(c * uGain * smoothstep(0.0, 0.35, k), smoothstep(0.0, 0.6, k) * 0.55);
  }`;
const HALO_FRAG = /* glsl */`
  varying vec2 vUv; varying float vId; uniform vec3 uCol; uniform float uGain, uTime, uFlick;
  void main() { float r = length(vUv * 2.0 - 1.0), a = max(exp(-r * 4.2) - 0.015, 0.0) + 0.5 * exp(-r * r * 60.0);
    float f = 1.0 - uFlick * (0.5 + 0.5 * sin(uTime * 9.0 + vId) * sin(uTime * 5.3 + vId * 2.0)); gl_FragColor = vec4(uCol * a * uGain * f, 0.0); }`;

function sprites(name, centers, frag, uniforms) {
  const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  g.setAttribute('aCenter', new THREE.InstancedBufferAttribute(new Float32Array(centers.flatMap((c) => c.toArray())), 3)); g.instanceCount = centers.length;
  const m = new THREE.ShaderMaterial({ vertexShader: FLAME_VERT, fragmentShader: frag, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); m.name = name;
  const o = new THREE.Mesh(g, m); o.name = `look_${name.toLowerCase()}`; o.frustumCulled = false; o.userData.noAO = true; o.renderOrder = 6; return o;
}

/** 바닥 반사: y = level 로 뒤집은 카메라로 장면을 한 번 더 그린다 (화면의 절반 크기) */
class FloorMirror {
  constructor(level, hide) {
    this.level = level; this.hide = hide; this.cam = new THREE.PerspectiveCamera(); this.vp = new THREE.Matrix4(); this.tris = 0;
    this.rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.rt.texture.name = 'look_mirror';
  }

  render(renderer, scene, cam) {
    const s = renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(2, s.x >> 1), h = Math.max(2, s.y >> 1); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    const c = this.cam, p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), f = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld), u = new THREE.Vector3(0, 1, 0).transformDirection(cam.matrixWorld);
    if (p.y <= this.level + 0.05) return;
    p.y = 2 * this.level - p.y; f.y *= -1; u.y *= -1; c.up.copy(u); c.position.copy(p); c.lookAt(p.clone().add(f)); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(true);
    c.projectionMatrix.makePerspective(...frustumOf(cam.fov, w / h, cam.near), cam.near, cam.far);
    this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    // 바닥 아래를 자르는 비스듬한 앞면 (Lengyel)
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.level).applyMatrix4(c.matrixWorldInverse), v = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = c.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(v.x) + e[8]) / e[0], (Math.sign(v.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v.multiplyScalar(2 / v.dot(q)); e[2] = v.x; e[6] = v.y; e[10] = v.z + 1; e[14] = v.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const vis = this.hide.map((o) => o.visible); this.hide.forEach((o) => { o.visible = false; });
    const prev = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate, nu = renderer.shadowMap.needsUpdate, t0 = renderer.info.render.triangles; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(prev);
    renderer.shadowMap.autoUpdate = au; renderer.shadowMap.needsUpdate = nu; this.tris = renderer.info.render.triangles - t0;
    this.hide.forEach((o, i) => { o.visible = vis[i]; });
  }
}
function frustumOf(fov, aspect, near) { const t = near * Math.tan(THREE.MathUtils.degToRad(fov / 2)); return [-t * aspect, t * aspect, t, -t]; }

/** 월드를 지은 뒤 1회. CSM 패치보다 앞에서 불러 소품도 그림자를 받게 한다 */
export function buildStage({ look, scene, mats, gunMats, clock, props = buildProps(mats) }) {
  const mood = look.mood, group = props.group, home = !look.map.buildWorld; // 군졸과 세워 둔 인물은 관아에만 있다
  const placed = placeModels(look.models, look.map.PLACES);
  const guards = home ? placeGuards(look.guard, mats) : { group: new THREE.Group(), tris: 0 }, chars = look.play || !home ? { group: new THREE.Group(), tris: 0, update() {} } : placeChars(look.chars, cloneSkinned, { gun: look.gun, gunMats }); // 싸움이 켜지면 서 있는 무리 대신 skirmish.js 의 인물이 나온다
  group.add(buildFoliage(props, look.pine), placed.group, guards.group, chars.group);
  console.info(`[boot] look props=${Math.round(props.tris)} models=${Math.round(placed.tris)} guards=${guards.tris} chars=${chars.tris} tris`);
  const glow = [], uTime = { value: 0 };
  if (mood.lamp.lit) {
    const L = mood.lamp, col = (c) => ({ value: new THREE.Color(...c) });
    glow.push(sprites('FLAME', props.fires.map((p) => p.clone().add(new THREE.Vector3(0, 0.62, 0))), FLAME_FRAG, { uSize: { value: new THREE.Vector2(0.95, 1.35) }, uUp: { value: 1 }, uTime, uGain: { value: 11 } }));
    glow.push(sprites('HALO_FIRE', props.fires.map((p) => p.clone().add(new THREE.Vector3(0, 0.45, 0))), HALO_FRAG, { uSize: { value: new THREE.Vector2(5.5, 5.5) }, uUp: { value: 0 }, uTime, uFlick: { value: 0.25 }, uCol: col(L.fireColor), uGain: { value: 0.55 } }));
    glow.push(sprites('HALO_LAMP', props.lanterns, HALO_FRAG, { uSize: { value: new THREE.Vector2(1.9, 1.9) }, uUp: { value: 0 }, uTime, uFlick: { value: 0 }, uCol: col(L.color), uGain: { value: 0.35 } }));
    for (const g of glow) group.add(g);
  }
  for (const k of ['LAMP_RED', 'LAMP_BLUE']) mats[k].emissiveIntensity = mood.lamp.emissive;
  gunMats.NACRE.emissiveIntensity = mood.nacre;
  scene.add(group);
  const hidden = []; scene.traverse((o) => { if (o.isMesh && (o.name === 'ground' || o.material?.name === 'PAVING')) hidden.push(o); });
  const mirror = mood.wet ? new FloorMirror(0.015, hidden) : null;
  const u = {
    uGiR: { value: look.gi[0] }, uGiG: { value: look.gi[1] }, uGiB: { value: look.gi[2] },
    uGiMisc: { value: new THREE.Vector4(openIrradiance(look.gi), mood.lamp.lit ? 1 : 0, mood.wet, 1) },
    uMirror: { value: mirror?.rt.texture ?? null }, uMirrorVP: { value: mirror?.vp ?? new THREE.Matrix4() }, uWetTune: { value: new THREE.Vector4(0.60, 0.05, 1.0, 3.6) },
  };
  const uGun = { ...u, uGiMisc: { value: u.uGiMisc.value.clone().setW(mood.gunFill).setY(mood.lamp.lit ? mood.gunSpec ?? 1 : 0) } }; // 눈앞의 총은 조금 더 밝혀 읽히게 한다
  return {
    props, group, mirror, uniforms: u, gunHidden: [],
    /** 재질 패치 (CSM·표면·총 셰이더 뒤에 1회) */
    patch(root) {
      const seen = new Set(); let n = 0;
      root.traverse((o) => { for (const m of [].concat(o.material ?? [])) {
        if (!m.isMeshStandardMaterial || seen.has(m)) continue; seen.add(m);
        const wet = !mood.wet ? null : ['PACKED_DIRT', 'PAVING'].includes(m.name) ? 'mirror' : ['GRANITE_BLOCK', 'GRANITE_WALL', 'ROOF_TILE', 'JAR'].includes(m.name) ? 'damp' : null;
        if (applyGi(m, m.userData.gun ? uGun : u, { lampSpec: mood.lamp.lit, wet })) n++;
      } });
      return n;
    },
    /** 샷의 빛을 이 룩의 때로 바꾼다 (카메라와 동작은 그대로) */
    relight: (shot) => ({ ...shot, sun: mood.sun, hemi: mood.hemi, lantern: mood.lantern, fog: mood.fog }),
    update(renderer, cam, viewmodelRoot) {
      uTime.value = clock.time; chars.update(clock.time);
      if (!mirror) return;
      const v = viewmodelRoot.visible; viewmodelRoot.visible = false; // 총은 바닥에 비치지 않는다
      mirror.render(renderer, scene, cam); viewmodelRoot.visible = v;
    },
  };
}
