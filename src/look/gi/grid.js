/** src/look/gi/grid.js: 구운 빛 격자의 자리와 읽는 식. 굽는 쪽(_bake.mjs)과 화면 쪽(../gi.js)이 같이 쓴다 */
export const GRID = Object.freeze({ nx: 93, ny: 10, nz: 93, min: -46, size: 92, y0: 0.15, yh: 8.85, yp: 1.5 }); // 가로 1 m, 세로는 바닥 쪽이 촘촘하다

/** 번호 → 월드 위치. 번호 = y·nx·nz + z·nx + x (3D 텍스처는 x, z, y 순) */
export function probePos(i) {
  const { nx, nz, ny, min, size, y0, yh, yp } = GRID, x = i % nx, z = Math.floor(i / nx) % nz, y = Math.floor(i / (nx * nz));
  return [min + (size * x) / (nx - 1), y0 + yh * (y / (ny - 1)) ** yp, min + (size * z) / (nz - 1)];
}

/** 방향별 조도 (GI_GLSL 의 giE 와 같은 식): E = π·R0·(a + (1-a)(p+1)q^p) */
export function sampleIrradiance(vol, x, y, z, n, out) {
  const { nx, ny, nz, min, size, y0, yh, yp } = GRID, cl = (v, m) => Math.min(Math.max(v, 0), m);
  const fx = cl(((x - min) / size) * (nx - 1), nx - 1.001), fz = cl(((z - min) / size) * (nz - 1), nz - 1.001), fy = cl(cl((y - y0) / yh, 1) ** (1 / yp) * (ny - 1), ny - 1.001);
  const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz), tx = fx - ix, ty = fy - iy, tz = fz - iz;
  for (let c = 0; c < 3; c++) {
    let r0 = 0, a = 0, b = 0, d = 0;
    for (let k = 0; k < 8; k++) {
      const w = (k & 1 ? tx : 1 - tx) * (k & 2 ? ty : 1 - ty) * (k & 4 ? tz : 1 - tz); if (w === 0) continue;
      const o = (((iy + ((k >> 1) & 1)) * nz + iz + ((k >> 2) & 1)) * nx + ix + (k & 1)) * 12 + c * 4;
      r0 += w * vol[o]; a += w * vol[o + 1]; b += w * vol[o + 2]; d += w * vol[o + 3];
    }
    const L = Math.hypot(a, b, d), r = Math.min(L / Math.max(r0, 1e-7), 0.999), q = 0.5 * (1 + (L > 1e-9 ? (a * n[0] + b * n[1] + d * n[2]) / L : 0)), p = 1 + 2 * r, h = (1 - r) / (1 + r);
    out[c] = Math.PI * r0 * (h + (1 - h) * (p + 1) * Math.max(q, 0) ** p);
  }
  return out;
}

/** 등불·횃불이 켜진 때의 기준 밝기 등은 trial1.js moods 가 갖는다 */
export const GI_GLSL = /* glsl */`
  uniform highp sampler3D uGiR, uGiG, uGiB;
  uniform vec4 uGiMisc;   // x 열린 하늘 아래 조도(휘도), y 등불 반짝임 세기, z 젖음, w 간접광 배율
  vec3 giUvw(vec3 p) {
    vec3 t = vec3((p.x - ${GRID.min.toFixed(1)}) / ${GRID.size.toFixed(1)}, (p.z - ${GRID.min.toFixed(1)}) / ${GRID.size.toFixed(1)}, pow(clamp((p.y - ${GRID.y0}) / ${GRID.yh}, 0.0, 1.0), ${(1 / GRID.yp).toFixed(5)}));
    const vec3 n = vec3(${GRID.nx.toFixed(1)}, ${GRID.nz.toFixed(1)}, ${GRID.ny.toFixed(1)});
    return (t * (n - 1.0) + 0.5) / n;
  }
  float giE1(vec4 s, vec3 n) {
    float L = length(s.yzw), r = min(L / max(s.x, 1e-6), 0.999), q = 0.5 * (1.0 + dot(s.yzw, n) / max(L, 1e-7)), p = 1.0 + 2.0 * r, a = (1.0 - r) / (1.0 + r);
    return 3.14159265 * s.x * (a + (1.0 - a) * (p + 1.0) * pow(max(q, 1e-4), p));
  }
`;
