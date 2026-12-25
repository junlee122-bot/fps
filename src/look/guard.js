/**
 * src/look/guard.js: 마당과 골목에 세운 조선 군졸 (look/trial1).
 *
 * 멈춘 자세의 모형이다. AI, 체력, 충돌체가 없어 총알과 사람이 지나간다: 적이 있을 때의 화면을 보려고 세운다.
 * 옷 재질은 월드 좌표로 무늬를 입히므로, 움직이는 캐릭터로 쓰려면 무늬 좌표를 몸에 붙이는 일이 따로 든다.
 */
import * as THREE from 'three';
import info from './guard/guard.js';

/** 자세, x, 발 y, z, 바라보는 곳 x z */
export const GUARDS = [
  ['stand', -40.75, 0, 14.2, -41.3, 23.6], ['kneel', -42.0, 0, 12.6, -41.3, 23.6], ['stand', -41.3, 0, 6.6, -41.3, 23.6],
  ['stand', -2.7, 0, -0.6, 1.5, 9.5], ['kneel', 1.1, 0, -4.6, 1.5, 9.5], ['stand', -9.9, 0, -6.4, 1.5, 9.5],
];

export async function loadGuard() {
  const tex = async (n, srgb) => { const img = new Image(); img.src = new URL(`./guard/${n}.webp`, import.meta.url).href; await img.decode(); const t = new THREE.Texture(img); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const [res, map, normalMap, hair] = await Promise.all([fetch(new URL('./guard/guard.bin', import.meta.url).href), tex('face_c', true), tex('face_n', false), tex('hair_c', true)]);
  if (!res.ok) throw new Error(`guard.bin ${res.status}`);
  const buf = await res.arrayBuffer(); if (buf.byteLength !== info.bytes) throw new Error('guard.bin 크기 불일치');
  const poses = {};
  for (const p of info.poses) poses[p.name] = p.groups.map(({ mat, vertices: n, triangles: t, off }) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, off[0], n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, off[1], n * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, off[2], n * 2), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, off[3], t * 3), 1));
    return { mat, geometry: g, tris: t };
  });
  return { poses, map, normalMap, hair };
}

export function placeGuards({ poses, map, normalMap, hair }, mats) {
  const own = { HEAD: new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.58, metalness: 0 }), HAIR: new THREE.MeshStandardMaterial({ map: hair, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.55, metalness: 0 }) };
  own.HEAD.name = 'GUARD_FACE'; own.HAIR.name = 'GUARD_HAIR';
  const group = new THREE.Group(); group.name = 'look_guards'; let tris = 0; const one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  for (const [name, parts] of Object.entries(poses)) {
    const at = GUARDS.filter((g) => g[0] === name); if (!at.length) continue;
    for (const { mat, geometry, tris: t } of parts) {
      const m = own[mat] ?? mats[mat]; if (!m) throw new Error(`군졸 재질 없음: ${mat}`);
      const im = new THREE.InstancedMesh(geometry, m, at.length); im.name = `look_guard_${name}_${mat}`;
      at.forEach(([, x, y, z, tx, tz], i) => im.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(x - tx, z - tz)), one)));
      im.castShadow = mat !== 'HAIR'; im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); tris += t * at.length;
    }
  }
  return { group, tris };
}
