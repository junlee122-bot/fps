/** unreal/tools/glbread.mjs: glTF/GLB 를 읽어 압축과 양자화를 푼다 (three.js 에 든 meshopt 해독기를 쓴다) */
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const NORM = { 5120: (v) => Math.max(v / 127, -1), 5121: (v) => v / 255, 5122: (v) => Math.max(v / 32767, -1), 5123: (v) => v / 65535 };

export async function openGltf(file) {
  await MeshoptDecoder.ready; const raw = readFileSync(file); let json, bin = null;
  if (raw.toString('ascii', 0, 4) === 'glTF') { const n = raw.readUInt32LE(12); json = JSON.parse(raw.subarray(20, 20 + n)); bin = raw.subarray(28 + n); } else json = JSON.parse(raw);
  const near = (uri) => { const p = join(dirname(file), decodeURIComponent(uri)); if (!existsSync(p)) throw new Error(`없는 파일: ${p}`); return readFileSync(p); };
  const buffers = json.buffers.map((b) => (b.uri ? near(b.uri) : bin)), views = [];
  const view = (i) => views[i] ??= (() => {
    const v = json.bufferViews[i], x = v.extensions?.EXT_meshopt_compression; if (!x) return { bytes: buffers[v.buffer].subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), stride: v.byteStride };
    const out = new Uint8Array(x.count * x.byteStride); MeshoptDecoder.decodeGltfBuffer(out, x.count, x.byteStride, new Uint8Array(buffers[x.buffer].subarray(x.byteOffset ?? 0, (x.byteOffset ?? 0) + x.byteLength)), x.mode, x.filter); return { bytes: out, stride: x.byteStride };
  })();
  /** 접근자 → float32(기본) 또는 있는 그대로의 정수 */
  const read = (i, keep = false) => {
    const a = json.accessors[i], T = TYPES[a.componentType], n = SIZE[a.type], w = T.BYTES_PER_ELEMENT; if (a.sparse) throw new Error('sparse 접근자는 다루지 않는다');
    const { bytes, stride } = view(a.bufferView), step = stride ?? w * n, base = a.byteOffset ?? 0, dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), get = { 1: T === Int8Array ? 'getInt8' : 'getUint8', 2: T === Int16Array ? 'getInt16' : 'getUint16', 4: T === Float32Array ? 'getFloat32' : 'getUint32' }[w];
    const out = keep ? new T(a.count * n) : new Float32Array(a.count * n), f = !keep && a.normalized ? NORM[a.componentType] : null;
    for (let e = 0; e < a.count; e++) for (let k = 0; k < n; k++) { const v = dv[get](base + e * step + k * w, true); out[e * n + k] = f ? f(v) : v; } return out;
  };
  const image = (i) => { const m = json.images[i], bytes = m.uri ? near(m.uri) : Buffer.from(view(m.bufferView).bytes); return { bytes, mime: m.mimeType ?? (/\.png$/i.test(m.uri) ? 'image/png' : 'image/jpeg') }; };
  return { json, read, image };
}
