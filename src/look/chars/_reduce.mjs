// src/look/chars/_reduce.mjs: Tripo 에서 받은 GLB 를 게임용으로 줄인다 (뼈대와 동작은 남긴다). 게임은 결과(*.glb)만 읽는다.
//   node src/look/chars/_reduce.mjs 받은.glb 결과.glb 삼각형수 그림크기 --tools <node_modules 가 있는 폴더>  (도구: models/_prepare.mjs 머리말과 같음)
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { statSync } from 'node:fs'; import path from 'node:path';
const [,, inp, out, target = '45000', size = '2048'] = process.argv, req = createRequire(path.resolve(process.argv[process.argv.indexOf('--tools') + 1], 'x.js')), imp = (m) => import(pathToFileURL(req.resolve(m)).href);
const { NodeIO } = await imp('@gltf-transform/core'), { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'), F = await imp('@gltf-transform/functions'), { MeshoptSimplifier, MeshoptDecoder, MeshoptEncoder } = await imp('meshoptimizer'), sharp = (await imp('sharp')).default;
await Promise.all([MeshoptSimplifier.ready, MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), doc = await io.read(inp), root = doc.getRoot();
const tris = () => root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((a, p) => a + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0), t0 = tris();
for (const e of root.listExtensionsUsed()) if (/meshopt|quantization/i.test(e.extensionName)) { if (/meshopt/i.test(e.extensionName)) e.dispose(); }
await doc.transform(F.dequantize(), F.weld(), F.simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, +target / t0), error: 0.01 }), F.prune(), F.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [+size, +size], quality: 86 }), F.quantize({ quantizePosition: 16, quantizeNormal: 10, quantizeTexcoord: 14 }));
await io.write(out, doc); console.log(JSON.stringify({ t0, tris: tris(), kB: Math.round(statSync(out).size / 1024), skins: root.listSkins().length, joints: root.listSkins()[0]?.listJoints().map((j) => j.getName()), anims: root.listAnimations().map((a) => a.getName()) }));
