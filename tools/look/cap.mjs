// 정해진 시점 캡처 (게이트 아님).
//   node tools/look/cap.mjs 결과.png 시점[,시점...] [주소값] [가로] [세로] [dpr] [프레임]
//   예) node tools/look/cap.mjs tmp/a.png courtyard_noon "look=trial1&map=pimat"
//   기본 게임이 그대로인지: node tools/look/cap.mjs tmp/p.png courtyard_noon,viewmodel_ads "" 1280 720 1 16  → 파일 해시를 docs/HANDOFF-ASTRA.md 의 값과 견준다
import { mkdirSync, readFileSync } from 'node:fs'; import { createHash } from 'node:crypto'; import path from 'node:path';
import { open, openGamePage, capturePng, realErrors } from './_open.mjs';
const [,, out, shots, q = '', w = '1280', h = '720', dpr = '1', settle = '24'] = process.argv;
mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const o = await open();
try {
  const g = await openGamePage(o.browser, { baseUrl: o.server.url, width: +w, height: +h, dpr: +dpr, query: `mode=fixed${q ? '&' + q : ''}`, timeout: 280000 }), list = shots.split(',');
  for (const s of list) {
    const file = list.length > 1 ? out.replace('.png', `_${s}.png`) : out;
    await g.page.evaluate(() => window.__harness.resetState()); await g.page.evaluate((n) => window.__harness.setShot(n), s); await g.page.evaluate((n) => window.__harness.stepFrames(n), +settle);
    await capturePng(g.page, file); console.log(s, createHash('sha256').update(readFileSync(file)).digest('hex'));
  }
  if (realErrors(g).length) console.log('ERRORS', realErrors(g).slice(0, 8).join('\n')); await g.close();
} catch (e) { console.log('FAIL', String(e).slice(0, 1500)); process.exitCode = 1; } finally { await o.close(); }
