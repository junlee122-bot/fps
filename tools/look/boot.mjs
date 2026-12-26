// 배포된 주소나 dist 가 뜨는지 확인 (게이트 아님).
//   node tools/look/boot.mjs https://joseon-cqb.vercel.app/ ["look=trial1&map=pimat"] [결과.png]
//   dist 를 볼 때: npm run build 뒤 FPS_SERVE_ROOT=dist node tools/look/boot.mjs local "look=trial1"
import path from 'node:path';
if (process.env.FPS_SERVE_ROOT) process.env.FPS_SERVE_ROOT = path.resolve(process.env.FPS_SERVE_ROOT);
const { open } = await import('./_open.mjs'), [,, where, q = '', out] = process.argv, o = await open(), t = Date.now(), bad = [], errors = []; let ok = 0;
try {
  const p = await o.browser.newPage({ viewport: { width: 960, height: 540 } }), base = where === 'local' ? `${o.server.url}/` : where;
  p.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${new URL(r.url()).pathname}`); else ok++; }); p.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  await p.goto(`${base}?mode=fixed${q ? '&' + q : ''}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => !!window.__harness, null, { timeout: 280000, polling: 500 }); await p.evaluate(() => window.__harness.ready); await p.evaluate(() => window.__harness.stepFrames(12));
  if (out) await p.screenshot({ path: out }); console.log('OK', Date.now() - t, 'ms', '받은 파일', ok, '실패', JSON.stringify(bad), '오류', JSON.stringify(errors)); if (errors.length) process.exitCode = 1;
} catch (e) { console.log('FAIL', String(e).slice(0, 400), JSON.stringify(bad), JSON.stringify(errors)); process.exitCode = 1; } finally { await o.close(); }
