/**
 * src/look/models/_pine.mjs: 솔가지 카드 무늬 (look/trial1). Poly Haven pine_sapling_small(CC0, 실물 스캔 텍스처)을 정사영으로 찍어 한 장에 담는다.
 *   node src/look/models/_pine.mjs --cache <받은 파일 폴더> --tools <도구 node_modules 폴더>
 * 칸 넷: 세 그루의 앞모습(줄기 밑동 제외), 첫 그루를 위에서 본 모습. pine_a.webp = 색+투명, pine_n.webp = 카드 기준 법선.
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const arg = (k) => process.argv[process.argv.indexOf(k) + 1], here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../..');
const dir = path.join(arg('--cache'), 'pine_sapling_small'), sharp = createRequire(path.join(arg('--tools'), 'x.js'))('sharp'), { chromium } = createRequire(`${root}/package.json`)('playwright');
const files = await (await fetch('https://api.polyhaven.com/files/pine_sapling_small', { headers: { 'User-Agent': 'asset-fetch/1.0' } })).json(), g = files.gltf['1k'].gltf;
for (const [p, u] of [['model.gltf', g.url], ...Object.entries(g.include).map(([p, f]) => [p, f.url])]) { const to = path.join(dir, p); if (existsSync(to)) continue; mkdirSync(path.dirname(to), { recursive: true }); writeFileSync(to, Buffer.from(await (await fetch(u, { headers: { 'User-Agent': 'asset-fetch/1.0' } })).arrayBuffer())); }
const html = `<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module">
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const S = 1024, r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: false }); r.setSize(S, S); r.setClearColor(0, 0); r.outputColorSpace = THREE.LinearSRGBColorSpace;
const gl = await new GLTFLoader().loadAsync('/m/model.gltf'), trees = gl.scene.children.filter((o) => { let m = 0; o.traverse((c) => { m += c.isMesh ? 1 : 0; }); return m; });
const mat = (map, mode) => new THREE.ShaderMaterial({ side: 2, uniforms: { t: { value: map } }, vertexShader: 'varying vec2 u; varying vec3 n; void main(){u=uv;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 u; varying vec3 n; uniform sampler2D t; void main(){ vec3 q=normalize(n); if(q.z<0.)q=-q; gl_FragColor=' + (mode ? 'vec4(q*.5+.5,1.)' : 'vec4(texture2D(t,u).rgb,1.)') + '; }' });
window.info = trees.map((t) => t.name); window.shot = (i, top, mode) => {
  const sc = new THREE.Scene(), t = trees[i].clone(true); t.position.set(0, 0, 0); t.traverse((o) => { if (o.isMesh) { const map = o.material.map; map.colorSpace = THREE.NoColorSpace; o.material = mat(map, mode); } }); sc.add(t); t.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(t), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), y0 = b.min.y + s.y * 0.20, h = top ? Math.max(s.x, s.z) : Math.max(b.max.y - y0, s.x), cam = new THREE.OrthographicCamera(-h / 2, h / 2, h / 2, -h / 2, 0, 50);
  if (top) { cam.position.set(c.x, b.max.y + 5, c.z); cam.up.set(0, 0, -1); cam.lookAt(c.x, 0, c.z); } else { cam.position.set(c.x, (y0 + b.max.y) / 2, b.max.z + 5); cam.lookAt(c.x, (y0 + b.max.y) / 2, c.z); }
  r.render(sc, cam); return r.domElement.toDataURL('image/png'); };
window.ok = 1;</script>`;
const T = { js: 'text/javascript', jpg: 'image/jpeg', gltf: 'model/gltf+json', bin: 'application/octet-stream' };
const srv = createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { s.setHeader('content-type', 'text/html'); return s.end(html); } const f = path.normalize(u.startsWith('/m/') ? path.join(dir, u.slice(3)) : path.join(root, 'node_modules', u)); if (!existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', T[f.split('.').pop()] ?? 'application/octet-stream'); s.end(readFileSync(f)); }).listen(0);
await new Promise((r) => srv.once('listening', r));
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('page', String(e).slice(0, 300))); await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction('window.ok', null, { timeout: 60000 }); console.log(await p.evaluate('window.info'));
  for (const mode of [0, 1]) {
    const cells = []; for (const [i, top] of [[0, 0], [1, 0], [2, 0], [0, 1]]) cells.push(await sharp(Buffer.from((await p.evaluate(([a, t, m]) => window.shot(a, t, m), [i, top, mode])).split(',')[1], 'base64')).resize(512, 512).raw().toBuffer());
    const o = Buffer.alloc(1024 * 1024 * 4); cells.forEach((c, k) => { for (let y = 0; y < 512; y++) c.copy(o, ((Math.floor(k / 2) * 512 + y) * 1024 + (k % 2) * 512) * 4, y * 512 * 4, (y + 1) * 512 * 4); });
    // 투명한 자리에 평균색을 깐다: 밉맵 가장자리가 검어지지 않는다
    let n = 0; const m = [0, 0, 0]; for (let i = 0; i < o.length; i += 4) if (o[i + 3] > 200) { n++; for (let c = 0; c < 3; c++) m[c] += o[i + c]; }
    for (let i = 0; i < o.length; i += 4) if (o[i + 3] < 128) { const k = o[i + 3] / 128; for (let c = 0; c < 3; c++) o[i + c] = o[i + c] * k + (m[c] / n) * (1 - k); }
    const out = path.join(here, mode ? 'pine_n.webp' : 'pine_a.webp'); await sharp(o, { raw: { width: 1024, height: 1024, channels: 4 } }).webp({ quality: 84, alphaQuality: 90, exact: true }).toFile(out); console.log(out, readFileSync(out).length, 'mean', m.map((v) => Math.round(v / n)), 'cover', (n / 1048576).toFixed(2));
  }
} finally { await b.close(); srv.close(); }
