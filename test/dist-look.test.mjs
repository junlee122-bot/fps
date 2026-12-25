// 배포본에 시험 룩(src/look)의 에셋이 빠짐없이 실리는지 본다. 모델 이름이 JSON 안에 있어서 번들러가 스스로 찾지 못하고,
// 빠지면 개발 서버에서는 멀쩡한데 배포본에서만 404 로 멈춘다 (2026-12-25 에 실제로 무기 네 개가 빠졌다). 부팅 확인은 하지 않는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

test('배포본: 룩의 JSON 이 가리키는 모델이 모두 실리고 소스 주소가 남지 않는다', () => {
  const out = mkdtempSync(join(tmpdir(), 'dist-look-'));
  try {
    const r = spawnSync(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, DEPLOY_BASE: '/fps/' } });
    assert.equal(r.status, 0, r.stderr);
    const assets = join(out, 'assets'), home = readdirSync(assets).filter((n) => /^look-[0-9a-f]{8}$/.test(n)); assert.equal(home.length, 1);
    let count = 0;
    for (const json of ['chars/cast.json', 'arms/arms.json']) {
      const at = join(assets, home[0], json), files = []; assert.ok(existsSync(at), json);
      JSON.parse(readFileSync(at, 'utf8'), (k, v) => { if (k === 'file' && typeof v === 'string') files.push(v); return v; });
      assert.ok(files.length > 0, `${json} 에 file 이 없다`);
      for (const f of files) { const p = join(at, '..', f); assert.ok(existsSync(p) && statSync(p).size > 0, `${json} → ${f} 가 배포본에 없다`); count++; }
    }
    assert.ok(count >= 10);
    const js = readdirSync(assets).filter((n) => n.endsWith('.js')).map((n) => readFileSync(join(assets, n), 'utf8')).join('\n');
    assert.ok(js.includes(`assets/${home[0]}/chars/`) && js.includes(`assets/${home[0]}/arms/`));
    assert.ok(!/new URL\([`'"]\.\/(chars|arms)\/[`'"]/.test(js), '번들에 소스 폴더 주소가 남았다');
  } finally { rmSync(out, { recursive: true, force: true }); }
});
