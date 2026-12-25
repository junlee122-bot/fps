# src/look/chars/_retouch.py: 직녀 모델의 기본색 그림에서 저고리에 번진 노랑을 지우고 GLB 에 다시 끼운다 (받은 GLB -> _reduce.mjs 앞 단계).
#   python3 src/look/chars/_retouch.py 받은.glb 고친.glb   (numpy, Pillow)
import sys, io, json, struct, numpy as np
from PIL import Image, ImageFilter
b0 = open(sys.argv[1], 'rb').read(); k = struct.unpack('<I', b0[12:16])[0]; j = json.loads(b0[20:20 + k]); bi = b0[28 + k:]
tex = j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']; v = j['bufferViews'][j['images'][j['textures'][tex]['source']]['bufferView']]; o = v.get('byteOffset', 0)
im = Image.open(io.BytesIO(bi[o:o + v['byteLength']])).convert('RGB'); a = np.asarray(im).astype(float) / 255; K = im.size[0] / 2048
mx, mn = a.max(2), a.min(2); d = mx - mn; s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
r, g, b = a[..., 0], a[..., 1], a[..., 2]; h = np.where(mx == r, ((g - b) / np.maximum(d, 1e-6)) % 6, np.where(mx == g, (b - r) / np.maximum(d, 1e-6) + 2, (r - g) / np.maximum(d, 1e-6) + 4)) * 60
soft = lambda m, n: np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(n * K))).astype(float) / 255
step = lambda x, lo, hi: np.clip((x - lo) / (hi - lo), 0, 1)
lum = a @ [0.2126, 0.7152, 0.0722]
yellow = step(h, 40, 46) * step(-h, -100, -90) * step(s, 0.28, 0.40) * step(lum, 0.07, 0.11)
bright = step(soft(mx, 5), 0.80, 0.90)
navy = (b - np.maximum(r, g) > 0.10) & (mx < 0.55) & (h > 222) & (h < 262); base = np.median(a[navy], 0); print('남색', base.round(3))
stain = yellow * (1 - bright) # 경계: 남색과 노랑이 함께 가까운, 채도가 빠진 어두운 띠 (머리카락은 더 어둡다)
band = step(soft(navy.astype(float), 40), 0.01, 0.05) * step(soft(stain, 40), 0.01, 0.05) * step(-mx, -0.62, -0.50) * step(lum, 0.072, 0.095) * step(-(b - np.maximum(r, g)), -0.17, -0.10) * step(-(r - g), -0.10, -0.06)
m = np.clip(soft(np.maximum(yellow, band), 1.5) * 1.5, 0, 1)[..., None]; bright = bright[..., None]
detail = np.clip(lum / np.maximum(soft(lum, 10), 0.03), 0.6, 1.5)[..., None]
to = np.clip(lum * 1.02, 0, 1)[..., None] * [1.0, 0.98, 0.93] * bright + base * detail * (1 - bright)
out = a * (1 - m) + to * m; Image.fromarray((np.clip(out, 0, 1) * 255).astype('uint8')).save(buf := io.BytesIO(), 'JPEG', quality=95); print('바꾼 화소', round(float((m > 0.5).mean()) * 100, 2), '%')
n = buf.getvalue(); bi += b'\0' * (-len(bi) % 4); v['byteOffset'] = len(bi); v['byteLength'] = len(n); bi += n + b'\0' * (-len(n) % 4); j['buffers'][0]['byteLength'] = len(bi)
s = json.dumps(j).encode(); s += b' ' * (-len(s) % 4); open(sys.argv[2], 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(bi)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(bi), b'BIN\0') + bi)
