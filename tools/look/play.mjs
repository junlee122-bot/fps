// 싸움이 도는지 확인 (게이트 아님).
//   node tools/look/play.mjs 앞이름 주소값 가로 세로 '[{"sim":600},{"step":12,"shot":"a"}]'
//   sim: 그리지 않고 흘려보낼 프레임, step: 그리며 흘려보낼 프레임, js: 페이지에서 실행할 식, shot: 저장할 이름
import { open, openGamePage, realErrors } from './_open.mjs';
const [,, prefix, q, w, h, steps] = process.argv, o = await open();
try {
  const g = await openGamePage(o.browser, { baseUrl: o.server.url, width: +w, height: +h, dpr: 1, query: `mode=fixed&play=1${q ? '&' + q : ''}`, timeout: 280000 });
  g.page.on('console', (m) => { if (/skirmish/.test(m.text())) console.log(m.text()); });
  for (const s of JSON.parse(steps)) {
    if (s.sim) await g.page.evaluate((n) => { const P = window.__pipeline, r = P.render; P.render = () => {}; return window.__harness.stepFrames(n).finally(() => { P.render = r; }); }, s.sim);
    if (s.js) console.log(JSON.stringify(await g.page.evaluate(s.js)));
    if (s.step) await g.page.evaluate((n) => window.__harness.stepFrames(n), s.step);
    if (s.shot) { await g.page.screenshot({ path: `${prefix}_${s.shot}.png` }); console.log(s.shot); }
  }
  if (realErrors(g).length) console.log('ERRORS', realErrors(g).slice(0, 5).join('\n').slice(0, 2500)); await g.close();
} catch (e) { console.log('FAIL', String(e).slice(0, 1800)); process.exitCode = 1; } finally { await o.close(); }
