/**
 * src/look/nav.js: 싸우는 인물의 길 찾기 (look/trial1). 충돌체에서 바로 재어 만든 격자 위의 A*.
 *
 * 시작점에서 물이 번지듯 갈 수 있는 칸만 잰다: 위에서 아래로 쏜 레이로 바닥 높이, 캡슐 겹침으로 몸이 서는지, 칸 사이 높이 차로 오르내릴 수 있는지.
 * 문턱, 마루, 계단은 높이 차로 걸러진다. 지붕 위와 2층은 다루지 않는다. 시각이나 난수를 쓰지 않으므로 같은 맵이면 늘 같은 격자다.
 */
const CELL = 0.4, HALF = 46, N = Math.round(HALF * 2 / CELL), UNKNOWN = -999, BLOCKED = -998, STEP = 0.4, DROP = 1.1;
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

/**
 * 눈에만 보이는 소품이 차지한 자리. 칸마다 0.25 m 층을 비트로 적는다. 인물과 플레이어가 소품을 뚫고 걷지 않게 할 뿐 탄도에는 쓰지 않는다
 * @param {(cb: (ax,ay,az,bx,by,bz,cx,cy,cz) => void) => void} triangles 세계 좌표 삼각형을 하나씩 넘기는 함수
 */
export function propCells(triangles) {
  const bits = new Uint32Array(N * N), c = (v) => Math.floor((v + HALF) / CELL), put = (x, y, z) => { const i = c(x), j = c(z), b = Math.floor(y / 0.25); if (i >= 0 && j >= 0 && i < N && j < N && b >= 0 && b < 32) bits[j * N + i] |= 1 << b; };
  triangles((ax, ay, az, bx, by, bz, cx, cy, cz) => {
    if (Math.min(ay, by, cy) > 7) return; const L = Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - ax, cy - ay, cz - az), Math.hypot(cx - bx, cy - by, cz - bz)), n = Math.min(24, Math.ceil(L / 0.2));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; put(ax * w + bx * u + cx * v, ay * w + by * u + cy * v, az * w + bz * u + cz * v); }
  });
  /** 발 높이 y 에 선 몸이 x, z 에서 소품에 닿는가 */
  const hits = (x, y, z) => { const i = c(x), j = c(z); if (i < 0 || j < 0 || i >= N || j >= N) return false; const a = Math.max(0, Math.ceil((y + 0.38) / 0.25)), b = Math.min(31, Math.floor((y + 1.35) / 0.25)); if (b < a) return false; let m = 0; for (let k = a; k <= b; k++) m |= 1 << k; return (bits[j * N + i] & m) !== 0; };
  return { hits };
}

export function buildNav({ raycast, overlap, from, solid = () => false, top = 2.5, radius = 0.36, height = 1.7 }) {
  const Y = new Float32Array(N * N).fill(UNKNOWN), wall = new Uint8Array(N * N), list = [], c = (v) => Math.floor((v + HALF) / CELL), x = (i) => (i + 0.5) * CELL - HALF;
  const measure = (i, j) => { const k = j * N + i; if (Y[k] !== UNKNOWN) return Y[k]; const px = x(i), pz = x(j), h = raycast(px, top, pz); if (h === null || solid(px, h, pz) || overlap(px, h + STEP + radius + 0.03, h + height - radius, pz, radius)) return (Y[k] = BLOCKED); return (Y[k] = h); };
  const pass = (a, b) => b > BLOCKED + 1 && b - a <= STEP && a - b <= DROP;
  const q = []; for (const [fx, fz] of from) { const i = c(fx), j = c(fz); for (let r = 0; r < 4 && q.length < 1; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (measure(i + di, j + dj) > BLOCKED + 1) q.push((j + dj) * N + i + di); }
  const seen = new Uint8Array(N * N); for (const k of q) seen[k] = 1;
  for (let head = 0; head < q.length; head++) { const k = q[head], i = k % N, j = (k / N) | 0; list.push(k); for (const [di, dj] of DIRS.slice(0, 4)) { const a = i + di, b = j + dj, n = b * N + a; if (a < 1 || b < 1 || a >= N - 1 || b >= N - 1 || seen[n] || !pass(Y[k], measure(a, b))) continue; seen[n] = 1; q.push(n); } }
  for (const k of list) { let w = 0; for (const [di, dj] of DIRS) if (!seen[k + di + dj * N]) w++; wall[k] = w; } // 벽에 붙은 칸은 조금 비싸다
  const ok = (k) => seen[k] === 1, G = new Float64Array(N * N), from_ = new Int32Array(N * N), mark = new Uint32Array(N * N); let run = 0;
  const nearest = (px, pz, py) => { const i = c(px), j = c(pz); let best = -1, bd = 1e9; for (let r = 0; r < 7; r++) { for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const a = i + di, b = j + dj, k = b * N + a; if (a < 0 || b < 0 || a >= N || b >= N || !ok(k)) continue; const d = di * di + dj * dj + (py === undefined ? 0 : (Y[k] - py) ** 2 * 9); if (d < bd) { bd = d; best = k; } } if (best >= 0 && r > 0) break; } return best; };
  const point = (k) => [x(k % N), Y[k], x((k / N) | 0)];
  /** 두 점 사이를 똑바로 걸을 수 있는가 */
  const straight = (a, b) => { const dx = b[0] - a[0], dz = b[2] - a[2], n = Math.ceil(Math.hypot(dx, dz) / 0.2); let y = a[1]; for (let i = 1; i <= n; i++) { const k = c(a[2] + dz * i / n) * N + c(a[0] + dx * i / n); if (!ok(k) || !pass(y, Y[k]) || wall[k] > 4) return false; y = Y[k]; } return true; };
  function path(a, b, avoid) {
    const s = nearest(a[0], a[2], a[1]), g = nearest(b[0], b[2], b[1]); if (s < 0 || g < 0) return null; if (s === g) return [point(g)];
    run++; const heap = [], F = [], gi = g % N, gj = (g / N) | 0, hx = (k) => { const dx = Math.abs(k % N - gi), dz = Math.abs(((k / N) | 0) - gj); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    const push = (k, f) => { let i = heap.length; heap.push(k); F.push(f); while (i) { const p = (i - 1) >> 1; if (F[p] <= f) break; heap[i] = heap[p]; F[i] = F[p]; i = p; } heap[i] = k; F[i] = f; };
    const pop = () => { const k = heap[0], lk = heap.pop(), lf = F.pop(); if (heap.length) { let i = 0; for (;;) { let m = 2 * i + 1; if (m >= heap.length) break; if (m + 1 < heap.length && F[m + 1] < F[m]) m++; if (F[m] >= lf) break; heap[i] = heap[m]; F[i] = F[m]; i = m; } heap[i] = lk; F[i] = lf; } return k; };
    G[s] = 0; mark[s] = run; from_[s] = -1; push(s, hx(s)); let steps = 0, found = false;
    while (heap.length && steps++ < 60000) {
      const k = pop(); if (k === g) { found = true; break; } const i = k % N, j = (k / N) | 0, base = G[k];
      for (const [di, dj, w] of DIRS) { const n = (j + dj) * N + i + di; if (!ok(n) || !pass(Y[k], Y[n]) || (di && dj && !(ok(j * N + i + di) && ok((j + dj) * N + i)))) continue; const v = base + w * (1 + wall[n] * 0.12) + Math.abs(Y[n] - Y[k]) + (avoid ? avoid(n) : 0); if (mark[n] === run && G[n] <= v) continue; mark[n] = run; G[n] = v; from_[n] = k; push(n, v + hx(n)); }
    }
    if (!found) return null; const cells = []; for (let k = g; k >= 0; k = from_[k]) cells.push(point(k)); cells.reverse();
    const out = []; let i = 0; while (i < cells.length - 1) { let j = Math.min(i + 40, cells.length - 1); while (j > i + 1 && !straight(cells[i], cells[j])) j--; out.push(cells[j]); i = j; } return out;
  }
  return { cells: list, count: list.length, point, nearest, path, straight, size: N, cell: CELL, heightAt: (px, pz) => { const k = c(pz) * N + c(px); return ok(k) ? Y[k] : null; }, openAt: (px, pz) => ok(c(pz) * N + c(px)) };
}
