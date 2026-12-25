/** src/look/foliage.js: 솔잎 뭉치와 풀포기 (look/trial1). 무늬는 캔버스에 획으로 그린다. 외부 소재 없음 */
import * as THREE from 'three';

function lcg(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

function card(size, draw) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const c = cv.getContext('2d'); draw(c, size);
  // 투명한 곳에도 가까운 색을 깔아 밉맵 가장자리가 검어지지 않게 한다
  const im = c.getImageData(0, 0, size, size), d = im.data; let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = r / n; d[i + 1] = g / n; d[i + 2] = b / n; d[i + 3] = 1; }
  c.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = false; return t;
}
const grass = () => card(128, (c, S) => {
  const R = lcg(5); c.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = S * (0.32 + 0.36 * R()), h = S * (0.35 + 0.6 * R()), b = (R() - 0.5) * S * 0.7, g = 0.6 + 0.6 * R(), dry = R();
    c.strokeStyle = `rgb(${(dry > 0.6 ? 150 : 112) * g | 0},${(dry > 0.6 ? 146 : 124) * g | 0},${(dry > 0.6 ? 112 : 84) * g | 0})`; c.lineWidth = 1.4 + 1.8 * R();
    c.beginPath(); c.moveTo(x, S); c.quadraticCurveTo(x + b * 0.2, S - h * 0.7, Math.min(S - 3, Math.max(3, x + b)), S - h); c.stroke();
  }
});

function cards(list) { // list: [{ c 중심, u 가로 반벡터, v 세로 반벡터, o 법선 기준점, k 무늬 칸(0~3, 없으면 전체) }]
  const pos = [], nrm = [], uv = [], idx = [], p = new THREE.Vector3(), n = new THREE.Vector3();
  for (const { c, u, v, o, k } of list) {
    const b = pos.length / 3;
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.copy(c).addScaledVector(u, s).addScaledVector(v, t); pos.push(p.x, p.y, p.z); n.copy(p).sub(o).normalize(); nrm.push(n.x, n.y, n.z); if (k === undefined) uv.push((s + 1) / 2, (t + 1) / 2); else uv.push((k % 2) * 0.5 + (s + 1) * 0.25, (k < 2 ? 0.5 : 0) + (t + 1) * 0.25); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
  return g;
}

export function buildFoliage({ clumps, tufts }, [pineA, pineN]) {
  const R = lcg(909), group = new THREE.Group(); group.name = 'look_foliage';
  const mk = (name, map, geo, shadow, extra = {}) => {
    const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.92, metalness: 0, ...extra }); m.name = name;
    // 잎은 얇다: 뒷면이라고 법선을 뒤집지 않고, 해를 등진 쪽도 조금 비쳐 밝다
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;\n#ifdef USE_NORMALMAP_TANGENTSPACE\n mat3 tbn = getTangentFrame(-vViewPosition, normal, vNormalMapUv);\n#endif')
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n reflectedLight.directSpecular *= 0.25; reflectedLight.directDiffuse *= 1.25; reflectedLight.indirectDiffuse *= 1.5;'); };
    m.customProgramCacheKey = () => 'leaf1';
    const o = new THREE.Mesh(geo, m); o.name = `look_${name.toLowerCase()}`; o.castShadow = shadow; o.receiveShadow = true; o.userData.noAO = true; group.add(o); return o; // AO 패스는 투명한 자리도 막힌 면으로 보므로 뺀다
  };
  const list = [], q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const [c, r] of clumps) for (let k = 0; k < 10; k++) { // 층진 솔가지: 위에서 본 판 셋을 눕히고, 앞모습 판 일곱을 비스듬히 세운다
    const top = k >= 7, yaw = R() * 6.283, lean = top ? -Math.PI / 2 + (R() - 0.5) * 0.7 : -0.25 - R() * 0.9; q.setFromEuler(e.set(lean, yaw, (R() - 0.5) * 0.6, 'YXZ'));
    const s = r * (top ? 1.35 : 1.15) * (0.85 + 0.4 * R()), off = new THREE.Vector3((R() - 0.5) * r * 1.3, (R() - 0.35) * r * 0.55, (R() - 0.5) * r * 1.3);
    list.push({ c: c.clone().add(off), u: new THREE.Vector3(s, 0, 0).applyQuaternion(q), v: new THREE.Vector3(0, s, 0).applyQuaternion(q), o: c.clone().add(new THREE.Vector3(0, -r * 0.9, 0)), k: top ? 3 : k % 3 });
  }
  mk('PINE', pineA, cards(list), true, { normalMap: pineN, alphaTest: 0.33, color: new THREE.Color(2.0, 2.15, 1.7) });
  const gl = [];
  for (const [x, z] of tufts) { const a = R() * 3.14, h = 0.09 + 0.10 * R(); for (let k = 0; k < 3; k++) { const b = a + k * 1.05; gl.push({ c: new THREE.Vector3(x, h * 0.95, z), u: new THREE.Vector3(Math.cos(b) * h, 0, Math.sin(b) * h), v: new THREE.Vector3(0, h, 0), o: new THREE.Vector3(x, -0.5, z) }); } }
  mk('GRASS', grass(), cards(gl), false);
  return group;
}
