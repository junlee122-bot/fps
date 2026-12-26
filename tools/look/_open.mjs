// 시험 룩 확인 도구의 공통 부분. 게이트가 아니다.
// 브라우저: CHROMIUM 환경변수 > 클라우드 컨테이너의 /opt/pw-browsers/chromium > playwright 가 받은 것 (npx playwright install chromium)
// 실제 그래픽카드로 보려면 FPS_GPU=1 (눈으로 볼 때만. 픽셀 비교에는 쓰지 않는다)
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { launchOptions } from '../lib/browser.mjs';
import { startServer } from '../lib/server.mjs';

export { openGamePage, capturePng } from '../lib/browser.mjs';
export async function open() {
  const o = launchOptions(), exe = process.env.CHROMIUM ?? (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
  const server = await startServer(), browser = await chromium.launch({ headless: o.headless, args: o.args, executablePath: exe });
  return { server, browser, async close() { await browser.close(); await server.close(); } };
}
// favicon 이 없어서 나는 404 는 뺀다. 이 알림에는 주소가 없어 다른 404 도 함께 빠진다. 빠진 파일은 boot.mjs 로 본다
export const realErrors = (g) => [...new Set(g.errors)].filter((e) => !/favicon|status of 404/.test(e));
