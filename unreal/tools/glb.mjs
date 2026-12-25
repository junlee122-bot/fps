/** unreal/tools/glb.mjs: 압축 없는 GLB 쓰기. 언리얼이 모르는 확장을 쓰지 않는다 */
const pad = (b, fill) => (b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4), fill)]) : b);
export function pack(json, bin) {
  const j = pad(Buffer.from(JSON.stringify(json)), 0x20), b = pad(bin, 0), h = Buffer.alloc(12), hj = Buffer.alloc(8), hb = Buffer.alloc(8);
  h.write('glTF', 0, 'ascii'); h.writeUInt32LE(2, 4); h.writeUInt32LE(12 + 8 + j.length + 8 + b.length, 8);
  hj.writeUInt32LE(j.length, 0); hj.write('JSON', 4, 'ascii'); hb.writeUInt32LE(b.length, 0); hb.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([h, hj, j, hb, b]);
}
/** three 의 속성(정규화 정수 포함)을 float32 로 푼다 */
function floats(a, n) {
  if (a.array instanceof Float32Array && a.itemSize === n && !a.isInterleavedBufferAttribute) return a.array;
  const c = a.count ?? a.array.length / a.itemSize, out = new Float32Array(c * n), get = ['getX', 'getY', 'getZ', 'getW']; for (let i = 0; i < c; i++) for (let k = 0; k < n; k++) out[i * n + k] = a[get[k]](i); return out;
}
/** list: [{ name, position, normal, uv?, extraUv?: [], color?, index?, material? }]. material 이 있으면 그 이름의 재질 칸을 만든다 */
export function writeGlb(list) {
  const json = { asset: { version: '2.0', generator: 'joseon-cqb' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [] }, chunks = []; let off = 0;
  const view = (arr, target) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), v = json.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: b.length, target }) - 1, q = pad(b, 0); chunks.push(q); off += q.length; return v; };
  const acc = (arr, type, comp, extra) => json.accessors.push({ bufferView: view(arr, extra ? 34962 : comp === 5126 ? 34962 : 34963), componentType: comp, count: arr.length / { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type], type, ...(extra ?? {}) }) - 1;
  const byName = new Map();
  for (const m of list) {
    const P = floats(m.position, 3), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < min[k]) min[k] = P[i]; if (P[i] > max[k]) max[k] = P[i]; }
    const prim = { attributes: { POSITION: acc(P, 'VEC3', 5126, { min, max }) } };
    if (m.normal) prim.attributes.NORMAL = acc(floats(m.normal, 3), 'VEC3', 5126);
    if (m.uv) prim.attributes.TEXCOORD_0 = acc(floats(m.uv, 2), 'VEC2', 5126);
    m.extraUv?.forEach((u, i) => { prim.attributes[`TEXCOORD_${i + 1}`] = acc(floats(u, 2), 'VEC2', 5126); });
    if (m.color) prim.attributes.COLOR_0 = acc(floats(m.color, 4), 'VEC4', 5126);
    prim.indices = acc(Uint32Array.from(m.index ? m.index.array : Array.from({ length: P.length / 3 }, (_, i) => i)), 'SCALAR', 5125);
    if (m.material) { json.materials ??= []; let i = json.materials.findIndex((x) => x.name === m.material); if (i < 0) i = json.materials.push({ name: m.material, pbrMetallicRoughness: {} }) - 1; prim.material = i; }
    let mi = byName.get(m.name); if (mi === undefined) { mi = json.meshes.push({ name: m.name, primitives: [] }) - 1; byName.set(m.name, mi); json.scenes[0].nodes.push(json.nodes.push({ name: m.name, mesh: mi }) - 1); }
    json.meshes[mi].primitives.push(prim);
  }
  json.buffers.push({ byteLength: off }); return pack(json, Buffer.concat(chunks));
}
