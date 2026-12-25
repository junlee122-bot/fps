/**
 * src/look/hud.js: 화면 표시 (look/trial1). 실제로 있는 값만 보인다: 무기 이름, 탄창에 남은 탄, 재장전 중, 바라보는 방위(십이지).
 * 체력은 아직 게임에 없어서 그리지 않는다. 글꼴: 고운바탕 굵은체에서 쓰는 글자만 추린 것 (SIL OFL 1.1, hud_font_OFL.txt).
 */
import * as THREE from 'three';

const NAME = { CARBINE: '카빈', SHOTGUN: '산탄총', DMR: '지정사수소총' };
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
#look-hud .tick { position: absolute; top: 6.1vh; left: 50%; width: 0.9vh; height: 0.9vh; margin-left: -0.45vh; transform: rotate(45deg); background: #63e6d8; box-shadow: 0 0 0.8vh rgba(70,230,215,.8); }`;

export function buildHud({ camera, fire }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const el = document.createElement('div'); el.id = 'look-hud';
  el.innerHTML = '<div class="dir"></div><div class="tick"></div><div class="ammo"><div class="w"></div><div class="n"></div><div class="pips"></div></div>'; document.body.append(el);
  const [dir, w, n, pips] = ['.dir', '.w', '.n', '.pips'].map((q) => el.querySelector(q)), f = new THREE.Vector3(); let last = '';
  const marks = ZODIAC.map((z, i) => { const s = document.createElement('span'); s.textContent = CARD[i] ?? z; if (i in CARD) s.className = 'c'; dir.append(s); return s; });
  return {
    el,
    update() {
      camera.getWorldDirection(f); const yaw = THREE.MathUtils.radToDeg(Math.atan2(f.x, -f.z)); // 북 = -Z, 동 = +X
      marks.forEach((s, i) => { const d = ((i * 30 - yaw) % 360 + 540) % 360 - 180; s.style.display = Math.abs(d) < 75 ? '' : 'none'; s.style.left = `${50 + d * 0.72}%`; });
      const c = fire.current, max = c.handling.magazine, key = `${c.id}|${c.ammo}|${c.reloading}`; if (key === last) return; last = key;
      w.textContent = c.reloading ? '장전 중' : NAME[c.id] ?? c.id; n.innerHTML = `${c.ammo}<small>/ ${max}</small>`; n.classList.toggle('low', c.ammo <= max * 0.25);
      pips.innerHTML = Array.from({ length: max }, (_, i) => `<i${i < c.ammo ? '' : ' class="off"'}></i>`).join('');
    },
  };
}
