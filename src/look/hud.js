/**
 * src/look/hud.js: 화면 표시 (look/trial1). 실제로 있는 값만 보인다: 무기 이름, 탄창에 남은 탄, 재장전 중, 바라보는 방위(십이지).
 * 싸움(skirmish.js)이 켜져 있으면 체력, 두 편의 남은 사람과 이긴 판, 남은 시간, 쓰러뜨린 기록, 맞은 쪽을 더 보인다. 글꼴: 고운바탕 굵은체에서 쓰는 글자만 추린 것 (SIL OFL 1.1, hud_font_OFL.txt).
 */
import * as THREE from 'three';

const NAME = { CARBINE: '카빈', SHOTGUN: '총통', DMR: '천보총' };
const ZODIAC = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'], CARD = { 0: '북', 3: '동', 6: '남', 9: '서' };
const CSS = `
@font-face { font-family: 'LookHud'; src: url('${new URL('./hud_font.woff2', import.meta.url).href}') format('woff2'); font-weight: 700; }
#look-hud { position: fixed; inset: 0; pointer-events: none; user-select: none; font: 700 calc(1.9vh) 'LookHud', serif; color: #f3e9d2; text-shadow: 0 0 0.5vh rgba(0,0,0,.85), 0 0.15vh 0.2vh rgba(0,0,0,.9); }
#look-hud .ammo { position: absolute; right: 3.2vh; bottom: 3.0vh; display: grid; justify-items: end; gap: 0.5vh; }
#look-hud .n { font-size: 6.2vh; line-height: 0.95; letter-spacing: 0.02em; } #look-hud .n small { font-size: 2.7vh; opacity: .72; margin-left: 0.5vh; }
#look-hud .n.low { color: #ff7a4a; }
#look-hud .pips { display: grid; grid-auto-flow: column; gap: 0.32vh; } #look-hud .pips i { width: 0.52vh; height: 1.5vh; transform: skewX(-14deg); background: #63e6d8; box-shadow: 0 0 0.7vh rgba(70,230,215,.65); } #look-hud .pips i.off { background: rgba(255,255,255,.18); box-shadow: none; }
#look-hud .dir { position: absolute; top: 2.2vh; left: 50%; width: 52vh; height: 4.2vh; margin-left: -26vh; overflow: hidden; -webkit-mask-image: linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent); mask-image: linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent); }
#look-hud .dir span { position: absolute; top: 0; width: 6vh; margin-left: -3vh; text-align: center; opacity: .72; } #look-hud .dir span.c { font-size: 2.5vh; opacity: 1; color: #ffd98a; }
#look-hud .tick { position: absolute; top: 6.1vh; left: 50%; width: 0.9vh; height: 0.9vh; margin-left: -0.45vh; transform: rotate(45deg); background: #63e6d8; box-shadow: 0 0 0.8vh rgba(70,230,215,.8); }
#look-hud .top { position: absolute; top: 8.2vh; left: 50%; transform: translateX(-50%); display: grid; grid-template-columns: 26vh 9vh 26vh; align-items: center; font-size: 1.8vh; } #look-hud .top > * { display: flex; align-items: center; gap: 1vh; } #look-hud .top .a { justify-content: flex-end; } #look-hud .top .t { justify-content: center; font-size: 2.6vh; }
#look-hud .top b { font-size: 2.6vh; } #look-hud .top i { width: 1vh; height: 1vh; transform: rotate(45deg); background: currentColor; box-shadow: 0 0 0.6vh currentColor; } #look-hud .top i.off { opacity: .22; box-shadow: none; } #look-hud .in { color: #ff9a6b; } #look-hud .out { color: #7fb4ff; }
#look-hud .hp { position: absolute; left: 3.2vh; bottom: 3vh; display: grid; gap: 0.7vh; } #look-hud .hp .v { font-size: 4.4vh; line-height: 1; } #look-hud .hp .v small { font-size: 2vh; margin-left: 1.2vh; opacity: .85; } #look-hud .hp .bar { width: 30vh; height: 1vh; background: rgba(0,0,0,.45); transform: skewX(-14deg); } #look-hud .hp .bar i { display: block; height: 100%; background: #f0dcae; transition: width .18s; } #look-hud .hp.low .bar i { background: #ff5a3c; } #look-hud .hp.low .v { color: #ff7a4a; }
#look-hud .feed { position: absolute; right: 3.2vh; top: 3vh; display: grid; justify-items: end; gap: 0.6vh; font-size: 1.75vh; } #look-hud .feed p { margin: 0; padding: 0.35vh 1.1vh; background: linear-gradient(90deg, transparent, rgba(0,0,0,.5) 30%); } #look-hud .feed em { font-style: normal; color: #cfc6b2; margin: 0 0.8vh; font-size: 1.5vh; }
#look-hud .msg { position: absolute; left: 0; right: 0; top: 24vh; text-align: center; opacity: 0; transition: opacity .25s; } #look-hud .msg.on { opacity: 1; } #look-hud .msg h1 { margin: 0; font-size: 5.4vh; letter-spacing: 0.12em; } #look-hud .msg p { margin: 1vh 0 0; font-size: 2.1vh; opacity: .9; }
#look-hud .dot { position: absolute; left: 50%; top: 50%; width: 0.42vh; height: 0.42vh; margin: -0.21vh; border-radius: 50%; background: #fff4d8; box-shadow: 0 0 0.3vh #000; } #look-hud .mark { position: absolute; left: 50%; top: 50%; width: 3vh; height: 3vh; margin: -1.5vh; opacity: 0; transform: rotate(45deg); background: linear-gradient(#fff,#fff) 50% 0/0.28vh 1vh no-repeat, linear-gradient(#fff,#fff) 50% 100%/0.28vh 1vh no-repeat, linear-gradient(#fff,#fff) 0 50%/1vh 0.28vh no-repeat, linear-gradient(#fff,#fff) 100% 50%/1vh 0.28vh no-repeat; } #look-hud .mark.kill { filter: sepia(1) saturate(9) hue-rotate(-38deg); }
#look-hud .hurt { position: absolute; inset: 0; opacity: 0; background: radial-gradient(ellipse at center, transparent 48%, rgba(150,12,0,.55)); } #look-hud .from { position: absolute; left: 50%; top: 50%; width: 36vh; height: 36vh; margin: -18vh; opacity: 0; border-radius: 50%; border: 0.9vh solid transparent; border-top-color: #ff4a30; -webkit-mask-image: linear-gradient(#000 14%, transparent 22%); mask-image: linear-gradient(#000 14%, transparent 22%); }`;

const ARM = { CARBINE: '카빈', SHOTGUN: '총통', DMR: '천보총' }, SIDE = { in: '인간계', out: '이세계' };

export function buildHud({ camera, fire, game = null }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const el = document.createElement('div'); el.id = 'look-hud';
  el.innerHTML = '<div class="dir"></div><div class="tick"></div><div class="ammo"><div class="w"></div><div class="n"></div><div class="pips"></div></div>'; document.body.append(el);
  if (game) el.insertAdjacentHTML('afterbegin', '<div class="hurt"></div><div class="from"></div><div class="dot"></div><div class="mark"></div><div class="top"><div class="a in"></div><div class="t"></div><div class="b out"></div></div><div class="hp"><div class="v"></div><div class="bar"><i></i></div></div><div class="feed"></div><div class="msg"><h1></h1><p></p></div>');
  const [dir, w, n, pips, ammo] = ['.dir', '.w', '.n', '.pips', '.ammo'].map((q) => el.querySelector(q)), f = new THREE.Vector3(); let last = '';
  const marks = ZODIAC.map((z, i) => { const s = document.createElement('span'); s.textContent = CARD[i] ?? z; if (i in CARD) s.className = 'c'; dir.append(s); return s; });
  const $ = game && Object.fromEntries(['hurt', 'from', 'dot', 'mark', 'a', 'b', 't', 'hp', 'v', 'feed', 'msg'].map((k) => [k, el.querySelector(`.${k}`)])), was = {}, put = (k, html) => { if (was[k] !== html) { was[k] = html; $[k].innerHTML = html; } };
  function war(yaw) {
    const G = game.state, you = game.you, alive = (s) => game.everyone.filter((a) => a.side === s).map((a) => a.alive).sort((x, y) => y - x), pip = (s) => { const l = alive(s).slice(0, 4); return l.map((on) => `<i${on ? '' : ' class="off"'}></i>`).join(''); };
    const sec = Math.max(0, Math.ceil(G.left)); put('a', `${SIDE.in} <b>${G.score.in}</b> ${pip('in')}`); put('b', `${pip('out')} <b>${G.score.out}</b> ${SIDE.out}`); put('t', `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
    const hp = Math.ceil(you.hp); put('v', `${hp}<small>${you.name}</small>`); const k = hp / you.max; if (was.bar !== k) { was.bar = k; $.hp.querySelector('i').style.width = `${k * 100}%`; $.hp.classList.toggle('low', k <= 0.35); }
    put('feed', G.feed.filter((x) => G.time - x.t < 7).map((x) => `<p><span class="${x.bySide}">${x.by}</span><em>${ARM[x.weapon]}${x.wall ? ' 담 너머' : ''}${x.head ? ' 머리' : ''}</em><span class="${x.side}">${x.who}</span></p>`).join(''));
    let h = '', p = ''; if (G.phase === 'wait') { h = '화면을 누르면 시작'; p = '이동 WASD, 달리기 Shift, 앉기 C, 총 바꾸기 1 2 3'; } else if (G.phase === 'over') { h = `${SIDE[G.winner]} 승리`; p = `${G.score.in} 대 ${G.score.out}`; } else if (G.time - G.start < 3) { h = you.name; p = `제${G.round}판, ${SIDE.out}를 막아라`; } else if (!you.alive) { h = '쓰러졌다'; p = game.watching ? `${game.watching} 곁에서 본다` : ''; }
    const key = `${h}|${p}`; if (was.msg !== key) { was.msg = key; if (h) { $.msg.querySelector('h1').textContent = h; $.msg.querySelector('p').textContent = p; } $.msg.classList.toggle('on', !!h); }
    const since = G.time - G.hitAt; $.mark.style.opacity = since < 0.28 ? 1 - since / 0.28 : 0; $.mark.classList.toggle('kill', G.hitKill); const pain = G.time - G.hurtAt, v = pain < 0.9 ? 1 - pain / 0.9 : 0; $.hurt.style.opacity = Math.max(v * 0.8, you.alive ? 0 : 0.35); $.from.style.opacity = you.alive ? v : 0;
    if (v > 0 && G.hurtFrom) { const c = camera.position; $.from.style.transform = `rotate(${THREE.MathUtils.radToDeg(Math.atan2(G.hurtFrom[0] - c.x, -(G.hurtFrom[1] - c.z))) - yaw}deg)`; }
    $.dot.style.opacity = you.alive ? Math.max(0, 0.85 - fire.current.adsBlend * 2) : 0; ammo.style.visibility = $.hp.style.visibility = you.alive ? '' : 'hidden';
  }
  return {
    el,
    update() {
      camera.getWorldDirection(f); const yaw = THREE.MathUtils.radToDeg(Math.atan2(f.x, -f.z)); // 북 = -Z, 동 = +X
      marks.forEach((s, i) => { const d = ((i * 30 - yaw) % 360 + 540) % 360 - 180; s.style.display = Math.abs(d) < 75 ? '' : 'none'; s.style.left = `${50 + d * 0.72}%`; });
      if (game) war(yaw);
      const c = fire.current, max = c.handling.magazine, key = `${c.id}|${c.ammo}|${c.reloading}`; if (key === last) return; last = key;
      w.textContent = c.reloading ? '장전 중' : NAME[c.id] ?? c.id; n.innerHTML = `${c.ammo}<small>/ ${max}</small>`; n.classList.toggle('low', c.ammo <= max * 0.25);
      pips.innerHTML = Array.from({ length: max }, (_, i) => `<i${i < c.ammo ? '' : ' class="off"'}></i>`).join('');
    },
  };
}
