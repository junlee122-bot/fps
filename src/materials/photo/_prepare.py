#!/usr/bin/env python3
"""src/materials/photo/_prepare.py: 사진 재질 묶기 (look/trial1).

Poly Haven(CC0) 원본을 받아 재질마다 WebP 3장으로 줄인다. 게임은 이 결과만 읽는다.
  <name>_a.webp  색(sRGB)
  <name>_n.webp  노멀(OpenGL, +Y 위)
  <name>_m.webp  R=AO, G=거칠기, B=높이
하늘은 원반을 지운 뒤 sqrt(L/max)로 8비트에 담는다 (sky.webp, 위 반구만).

  python3 src/materials/photo/_prepare.py --cache <원본을 둘 폴더>

결과 목록과 평균색은 manifest.js 에 적힌다. 셰이더가 평균색으로 나눠 우리 목표 알베도에 맞춘다.
"""
import argparse, hashlib, json, os, urllib.request
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/{res}/{id}/{id}_{map}_{res}.jpg'
HDR = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/{id}_4k.hdr'
API = 'https://api.polyhaven.com/info/{id}'
UA = {'User-Agent': 'texture-prepare/1.0'}

# name: (Poly Haven id, 결과 해상도, 저장소에서 쓰는 한 변 길이 m, 자르기[원본 4k 좌표 x,y,w,h] 또는 None)
SETS = {
    'dirt':    ('stadium_limestone_gravel_floor', 1024, 2.0, None),
    'block':   ('rock_tile_floor', 1024, 1.96, None),
    'hewn':    ('rock_tile_floor', 512, 0.5, 'auto'),
    'wall':    ('japanese_stone_wall', 1024, 1.9, None),
    'timber':  ('rough_wood', 1024, 0.8, None),
    'plank':   ('old_planks_02', 1024, 2.0, None),
    'plaster': ('grey_plaster_03', 1024, 1.6, None),
    'clay':    ('patterned_clay_plaster', 1024, 2.0, None),
    'tile':    ('concrete_floor_worn_001', 512, 1.2, None),
    'leather': ('fabric_leather_02', 512, 0.5, None),
    'linen':   ('rough_linen', 512, 0.27, None),
    'lacquer': ('wood_table_001', 1024, 1.5, None),
    'thatch':  ('thatch_roof_angled', 512, 0.9, None),
}
# 룩의 때(mood)마다 하늘 하나: 맑은 낮, 비 갠 밤의 먹구름
SKIES = {'sky': 'kloofendal_48d_partly_cloudy_puresky', 'sky_storm': 'overcast_soil_puresky'}


def fetch(url, cache):
    p = os.path.join(cache, url.rsplit('/', 1)[1])
    if not os.path.exists(p):
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r, open(p + '.part', 'wb') as f:
            f.write(r.read())
        os.replace(p + '.part', p)
    return p


def lin(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def load(p, mode='RGB'):
    return np.asarray(Image.open(p).convert(mode)).astype(np.float32)


def pick_block(albedo, side):
    """블록 사이 줄눈을 피해 가장 고른 정사각형을 찾는다 (휘도 표준편차 최소)."""
    g = albedo.mean(axis=2)
    small = np.asarray(Image.fromarray(g).resize((256, 256), Image.BOX))
    k = max(2, round(side / albedo.shape[0] * 256))
    best = None
    for y in range(0, 256 - k, 3):
        for x in range(0, 256 - k, 3):
            w = small[y:y + k, x:x + k]
            s = w.std() + 0.6 * abs(w.mean() - w.min()) * 0.2
            if best is None or s < best[0]:
                best = (s, x, y)
    f = albedo.shape[0] / 256
    return int(best[1] * f), int(best[2] * f)


def tileable(a, blend=0.22):
    """가장자리를 반대쪽과 겹쳐 이음새를 없앤다."""
    n = a.shape[0]; b = int(n * blend)
    for ax in (0, 1):
        a = np.moveaxis(a, ax, 0)
        t = np.linspace(0, 1, b)[:, None, None]; t = t * t * (3 - 2 * t)
        head = a[:b] * t + a[n - b:] * (1 - t)
        a = np.concatenate([head, a[b:n - b]], axis=0)
        a = np.moveaxis(a, 0, ax)
    return a


def save(arr, path, size, q):
    im = Image.fromarray(np.clip(arr + 0.5, 0, 255).astype(np.uint8))
    if im.size != (size, size):
        im = im.resize((size, size), Image.LANCZOS)
    im.save(path, 'WEBP', quality=q, method=6)
    return np.asarray(im)


def read_hdr(p):
    """Radiance RGBE (새 RLE) 읽기."""
    with open(p, 'rb') as f:
        data = f.read()
    i = data.index(b'\n\n') + 2
    j = data.index(b'\n', i)
    _, h, _, w = data[i:j].split(); h, w = int(h), int(w)
    buf = np.frombuffer(data, np.uint8); pos = j + 1
    out = np.empty((h, w, 4), np.uint8)
    for y in range(h):
        assert buf[pos] == 2 and buf[pos + 1] == 2
        pos += 4
        for c in range(4):
            x = 0; row = out[y, :, c]
            while x < w:
                n = int(buf[pos]); pos += 1
                if n > 128:
                    n -= 128; row[x:x + n] = buf[pos]; pos += 1
                else:
                    row[x:x + n] = buf[pos:pos + n]; pos += n
                x += n
    e = np.ldexp(1.0, out[..., 3].astype(np.int32) - 136).astype(np.float32)
    return out[..., :3].astype(np.float32) * e[..., None]


def sky(cache, man, name, SKY):
    info = json.loads(open(fetch(API.format(id=SKY), cache)).read())
    hdr = read_hdr(fetch(HDR.format(id=SKY), cache))
    h, w, _ = hdr.shape
    lum = hdr @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    iy, ix = np.unravel_index(np.argmax(lum), lum.shape)
    elev = 90 - (iy + 0.5) / h * 180
    up = hdr[:h // 2]
    # 태양 원반: 직사광은 그림자 맵을 가진 광원이 맡으므로 하늘 그림에서는 상한을 둔다
    el = np.pi / 2 - (np.arange(h // 2) + 0.5) / h * np.pi
    sinw = np.sin(el) * np.cos(el) * (np.pi / h) * (2 * np.pi / w)
    cap = float(np.percentile(lum[:h // 2], 99.0))
    k = np.minimum(1.0, cap / np.maximum(lum[:h // 2], 1e-6))[..., None]
    up = up * k
    mx = float(up.max())
    ehor = (up * sinw[:, None, None]).sum(axis=(0, 1))
    enc = np.sqrt(up / mx) * 255
    im = Image.fromarray(np.clip(enc + 0.5, 0, 255).astype(np.uint8))
    im.save(os.path.join(HERE, f'{name}.webp'), 'WEBP', quality=92, method=6)
    # 빛 굽기(look/gi/_bake.mjs)가 쓰는 거친 하늘 표: 고도 6 × 방위 24 칸의 평균 (부호화 단위 0..1)
    tab = (up / mx)[: h // 2 // 6 * 6].reshape(6, h // 2 // 6, -1, 3).mean(axis=1)
    tab = tab[:, : w // 24 * 24].reshape(6, 24, w // 24, 3).mean(axis=2)
    man.setdefault('skies', {})[name] = {'authors': sorted(info.get('authors', {})), 'table': [[round(float(v), 4) for v in c] for row in tab for c in row], 'asset': SKY, 'url': f'https://polyhaven.com/a/{SKY}', 'max': mx, 'cap': cap,
                  'sunU': (ix + 0.5) / w, 'sunElevDeg': round(float(elev), 2),
                  'horizontalIrradiance': [round(float(v), 5) for v in ehor], 'width': w, 'height': h // 2}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--cache', required=True); ap.add_argument('--only', default='')
    a = ap.parse_args(); os.makedirs(a.cache, exist_ok=True)
    mp = os.path.join(HERE, 'manifest.js')
    man = json.loads(open(mp).read().split('export default ', 1)[1].rstrip().rstrip(';')) if a.only and os.path.exists(mp) else {'license': 'CC0-1.0 (https://polyhaven.com/license)', 'sets': {}}
    for name, (pid, size, tile, crop) in SETS.items():
        if a.only and name not in a.only.split(','):
            continue
        res = '4k' if crop else '1k'
        paths = {m: fetch(TEX.format(res=res, id=pid, map=m), a.cache) for m in ('diff', 'nor_gl', 'arm', 'disp')}
        info = json.loads(open(fetch(API.format(id=pid), a.cache)).read())
        d, n, r, h = load(paths['diff']), load(paths['nor_gl']), load(paths['arm']), load(paths['disp'], 'L')
        if h.shape != d.shape[:2]:
            h = np.asarray(Image.fromarray(h).resize((d.shape[1], d.shape[0]), Image.BILINEAR))
        if crop == 'auto':
            side = int(d.shape[0] * 0.20)
            x, y = pick_block(d, side)
            cut = lambda z: tileable(z[y:y + side, x:x + side].reshape(side, side, -1))
            d, n, r, h = cut(d), cut(n), cut(r), cut(h)[..., 0]
            crop = [x, y, side, side]
        # 높이는 재질마다 폭이 달라 1~99% 구간을 0..1 로 편다
        lo, hi = np.percentile(h, [1, 99]); h = np.clip((h - lo) / max(hi - lo, 1e-3), 0, 1) * 255
        # AO 는 원본마다 기준이 다르다 (회벽 하나는 평균 0.27 이었다). 90% 지점을 '그늘 없음'으로 맞춘다
        ao = np.clip(r[..., 0] / max(np.percentile(r[..., 0], 90), 1.0), 0, 1) * 255
        out = save(d, os.path.join(HERE, f'{name}_a.webp'), size, 82)
        save(n, os.path.join(HERE, f'{name}_n.webp'), size, 86)
        save(np.dstack([ao, r[..., 1], h]), os.path.join(HERE, f'{name}_m.webp'), size, 82)
        ml = lin(out.astype(np.float32)).reshape(-1, 3).mean(axis=0)
        man['sets'][name] = {
            'asset': pid, 'url': f'https://polyhaven.com/a/{pid}', 'authors': sorted(info.get('authors', {})),
            'tileM': tile, 'size': size, 'crop': crop, 'meanLinear': [round(float(v), 5) for v in ml],
            'sha256': {m: hashlib.sha256(open(p, 'rb').read()).hexdigest()[:16] for m, p in paths.items()},
        }
        print(name, pid, man['sets'][name]['meanLinear'], man['sets'][name]['authors'])
    for name, pid in SKIES.items():
        if not a.only or name in a.only.split(','):
            sky(a.cache, man, name, pid); print(name, {k: v for k, v in man['skies'][name].items() if k != 'table'})
    man.pop('sky', None)
    with open(mp, 'w') as f:  # 브라우저가 바로 import 하도록 JS 로 쓴다
        f.write('// _prepare.py 가 만든 파일. 직접 고치지 않는다\nexport default ' + json.dumps(man, ensure_ascii=False, indent=1, default=float) + ';\n')


if __name__ == '__main__':
    main()
