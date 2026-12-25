// vite.config.js — P5 정적 배포 빌드 전용 (발주자 요청 2026-09-18, CONTRACT-NOTES "P5 요구사항").
//
// 하네스·게이트는 vite 를 쓰지 않는다: tools/lib/server.mjs 가 리포 루트를 그대로 서빙하고 index.html 의 import map 이
// /node_modules/three/… 를 가리킨다. 이 설정은 `vite build` 에서만 동작하며 소스 index.html 은 바이트 하나 바꾸지 않는다 —
// 빌드 시 HTML 변환으로 (1) import map 을 제거하고(번들이 three 를 포함) (2) "플레이·확인용 빌드. 게이트 대상 아님" 배너와
// noindex 를 삽입한다. 배포본은 게이트가 검증한 dev 빌드와 동일하다는 보장이 없다(미니파이·트리셰이킹). docs/DEPLOY.md 참조.
//
//   npm run build                      → dist/  (base '/', Vercel)
//   DEPLOY_BASE=/fps/ npm run build    → GitHub Pages 등 하위 경로 호스팅
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { defineConfig } from 'vite';

const BANNER_TEXT = '플레이·확인용 빌드. 게이트 대상 아님';

function deployHtml() {
  return {
    name: 'joseon-cqb-deploy-html',
    apply: 'build',
    transformIndexHtml(html) {
      // (1) import map 제거 — 번들이 three 를 포함하므로 남겨두면 브라우저가 /node_modules 를 찾다 실패한다.
      const stripped = html.replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '');
      // (2) 배너 + noindex. 캔버스 위 고정 오버레이, 포인터 통과(pointer-events:none) — 입력에 영향 없음.
      const banner =
        `<meta name="robots" content="noindex" />\n` +
        `<style>#deploy-banner{position:fixed;top:0;left:0;right:0;z-index:9999;pointer-events:none;` +
        `font:12px/1.6 system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.55);text-align:center;letter-spacing:.02em}</style>\n`;
      const bannerBody = `<div id="deploy-banner">${BANNER_TEXT} — build ${process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? process.env.GITHUB_SHA?.slice(0, 7) ?? 'local'}</div>\n`;
      return stripped.replace('</head>', banner + '</head>').replace('<body>', '<body>\n  ' + bannerBody);
    },
  };
}

/**
 * 폴더째 가리키는 에셋 주소 `new URL('./chars/', import.meta.url)` 를 배포본에서도 살린다 (src/look/chars.js, arms.js).
 * vite 는 파일 하나를 가리키는 리터럴만 찾아 싣기 때문에, 파일 이름이 JSON 안에 있는 폴더는 통째로 빠지고 404 가 난다.
 * 폴더의 파일을 전부 dist/assets/<윗폴더>-<내용 해시>/<폴더>/ 에 싣고 주소를 그쪽으로 바꾼다. JSON 이 옆 폴더(`../arms/x.glb`)를 가리키기도 해서
 * 폴더끼리의 자리를 지킨다. `_` 로 시작하는 것과 .js/.mjs 는 만드는 도구라 뺀다.
 */
function assetDirs() {
  const parents = new Map(), dirs = new Map();
  const filesIn = (dir) => readdirSync(dir, { withFileTypes: true }).filter((f) => f.isFile() && !f.name.startsWith('_') && !['.js', '.mjs'].includes(extname(f.name))).map((f) => f.name).sort();
  const homeOf = (parent) => {
    if (!parents.has(parent)) {
      const h = createHash('sha256');
      for (const d of readdirSync(parent, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) for (const f of filesIn(join(parent, d))) h.update(`${d}/${f}`).update(readFileSync(join(parent, d, f)));
      parents.set(parent, `assets/${basename(parent)}-${h.digest('hex').slice(0, 8)}`);
    }
    return parents.get(parent);
  };
  return {
    name: 'joseon-cqb-asset-dirs',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!/\/src\/.*\.js$/.test(id) || !code.includes('import.meta.url')) return null;
      const out = code.replace(/new URL\('\.\/([\w-]+)\/', import\.meta\.url\)/g, (_, name) => {
        const parent = dirname(id), to = `${homeOf(parent)}/${name}`; dirs.set(join(parent, name), to);
        return `new URL(import.meta.env.BASE_URL + ${JSON.stringify(`${to}/`)}, location.href)`;
      });
      return out === code ? null : { code: out, map: null };
    },
    generateBundle() {
      for (const [dir, to] of dirs) for (const f of filesIn(dir)) this.emitFile({ type: 'asset', fileName: `${to}/${f}`, source: readFileSync(join(dir, f)) });
    },
  };
}

export default defineConfig({
  base: process.env.DEPLOY_BASE ?? '/',
  plugins: [deployHtml(), assetDirs()],
  build: {
    target: 'es2022',          // src/main.js 는 top-level await 를 쓴다
    sourcemap: false,
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000, // three 단일 청크 경고 억제 (에셋 0, 의존성 1개)
  },
});
