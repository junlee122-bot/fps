// 원하는 자리에서 여러 장 (게이트 아님).
//   node tools/look/view.mjs 앞이름 주소값 가로 세로 프레임 '{"이름":{"pos":[x,y,z],"target":[x,y,z],"fov":70}}'
//   예) node tools/look/view.mjs tmp/lane "look=trial1&map=pimat&mood=night" 1280 720 24 '{"a":{"pos":[0,1.6,20],"target":[0,1.5,0]}}'
import { open, openGamePage, capturePng, realErrors } from './_open.mjs';
const [,, prefix, q, w, h, settle, views] = process.argv, o = await open();
try {
  const g = await openGamePage(o.browser, { baseUrl: o.server.url, width: +w, height: +h, dpr: 1, query: `mode=fixed${q ? '&' + q : ''}`, timeout: 280000 });
  for (const [name, v] of Object.entries(JSON.parse(views))) {
    await g.page.evaluate((v) => {
      window.__harness.resetState(); window.__harness.setShot(v.shot ?? 'courtyard_noon'); if (!v.pos) return;
      const cam = window.__pipeline.camera; cam.position.set(...v.pos); cam.fov = v.fov ?? 70; cam.updateProjectionMatrix(); cam.lookAt(...v.target); cam.updateMatrixWorld(true); window.__pipeline.reset();
    }, v);
    await g.page.evaluate((n) => window.__harness.stepFrames(n), +settle); await capturePng(g.page, `${prefix}_${name}.png`); console.log(name);
  }
  if (realErrors(g).length) console.log('ERRORS', realErrors(g).slice(0, 5).join('\n')); await g.close();
} catch (e) { console.log('FAIL', String(e).slice(0, 1500)); process.exitCode = 1; } finally { await o.close(); }
