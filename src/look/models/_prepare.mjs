/**
 * src/look/models/_prepare.mjs: Poly Haven(CC0) 모델을 받아 게임용으로 줄인다 (look/trial1). 게임은 결과(*.glb, manifest.js)만 읽는다.
 *   node src/look/models/_prepare.mjs --cache <받은 파일 폴더> --tools <node_modules 가 있는 폴더> [--only a,b]
 * 도구 폴더: npm i @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp (저장소 의존성에는 넣지 않는다)
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

/** 이름: [원본, 목표 삼각형(변형 하나), 텍스처 크기, 쓸 변형 수] */
export const MODELS = {
  basket: ['wicker_basket_02', 6000, 1024], bucket: ['wooden_bucket_01', 2600, 1024], tub: ['wooden_bucket_02', 3000, 1024],
  crock: ['ceramic_pot', 3000, 1024], basin: ['brass_pot_02', 2400, 512], axe: ['wooden_axe', 2000, 512], stump: ['tree_stump_01', 5000, 1024], branches: ['dry_branches_medium_01', 1400, 512],
  mossrock: ['rock_moss_set_01', 2200, 1024], boulder: ['namaqualand_boulder_04', 5000, 1024], log: ['dead_tree_trunk_02', 5000, 1024],
  shrub: ['shrub_04', 5200, 1024, 3], bush: ['shrub_03', 2800, 1024, 3], weed: ['weed_plant_02', 1400, 512, 4], fern: ['fern_02', 2100, 1024, 3],
};
const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cache = arg('--cache'), tools = arg('--tools'), only = arg('--only')?.split(','); mkdirSync(cache, { recursive: true });
  const req = createRequire(path.join(tools, 'x.js')), imp = (m) => import(pathToFileURL(req.resolve(m)).href);
  const { NodeIO } = await imp('@gltf-transform/core'), { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'), F = await imp('@gltf-transform/functions'), { MeshoptSimplifier } = await imp('meshoptimizer'), sharp = (await imp('sharp')).default;
  await MeshoptSimplifier.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), here = path.dirname(fileURLToPath(import.meta.url)), mf = path.join(here, 'manifest.js');
  const man = existsSync(mf) ? JSON.parse(readFileSync(mf, 'utf8').split('export default ')[1].trim().replace(/;$/, '')) : {};
  const get = async (url, to) => { if (existsSync(to)) return readFileSync(to); const r = await fetch(url, { headers: { 'User-Agent': 'asset-fetch/1.0' } }); if (!r.ok) throw new Error(`${r.status} ${url}`); const b = Buffer.from(await r.arrayBuffer()); mkdirSync(path.dirname(to), { recursive: true }); writeFileSync(to, b); return b; };
  await Promise.all(Object.entries(MODELS).filter(([n]) => !only || only.includes(n)).map(async ([name, [id, target, size, keep = 99]]) => {
    const dir = path.join(cache, id), files = JSON.parse(await get(`https://api.polyhaven.com/files/${id}`, `${dir}/files.json`)), info = JSON.parse(await get(`https://api.polyhaven.com/info/${id}`, `${dir}/info.json`));
    const g = files.gltf['1k'].gltf; await get(g.url, `${dir}/model.gltf`); await Promise.all(Object.entries(g.include).map(([p, f]) => get(f.url, `${dir}/${p}`)));
    const doc = await io.read(`${dir}/model.gltf`), root = doc.getRoot(), src = root.listMeshes().reduce((a, m) => a + tris(m), 0);
    root.listNodes().filter((n) => n.getMesh()).slice(keep).forEach((n) => n.dispose());
    await doc.transform(F.dedup(), F.prune(), F.flatten(), F.weld());
    for (const m of root.listMeshes()) { const t = tris(m); if (t > target) for (const p of m.listPrimitives()) F.simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: target / t, error: 0.04, lockBorder: false }); }
    await doc.transform(F.prune(), F.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 82 }), F.quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
    const out = await io.writeBinary(doc); writeFileSync(path.join(here, `${name}.glb`), out);
    man[name] = { asset: id, url: `https://polyhaven.com/a/${id}`, authors: Object.keys(info.authors ?? {}).sort(), sourceTris: src, tris: root.listMeshes().map(tris), kB: Math.round(out.length / 1024), sha256: createHash('sha256').update(out).digest('hex').slice(0, 16) };
    console.log(name, JSON.stringify({ src, tris: man[name].tris, kB: man[name].kB, mats: root.listMaterials().map((m) => `${m.getAlphaMode()}`) }));
  }));
  writeFileSync(mf, `// _prepare.mjs 가 만든 파일. 직접 고치지 않는다. 전부 CC0 1.0 (https://polyhaven.com/license)\nexport default ${JSON.stringify(Object.fromEntries(Object.entries(man).sort()), null, 1)};\n`);
  function tris(m) { return m.listPrimitives().reduce((a, p) => a + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0); }
}
