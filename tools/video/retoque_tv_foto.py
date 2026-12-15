# Retoque: tira o selo de eficiência energética colado na tela da TV (IMG_2168), preenchendo com a tela ao redor.
import sys, cv2, numpy as np
src, out, zoom = sys.argv[1], sys.argv[2], sys.argv[3]
im = cv2.imread(src)
x0, y0, x1, y1 = 1370, 530, 1450, 645                 # janela em volta do selo
reg = im[y0:y1, x0:x1]
cinza = cv2.cvtColor(reg, cv2.COLOR_BGR2GRAY)
fundo = np.median(cinza)
mask = (cinza.astype(int) > fundo + 18).astype(np.uint8) * 255   # o selo é bem mais claro que a tela
n, lab, st, _ = cv2.connectedComponentsWithStats(mask)
maior = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
x, y, w, h = st[maior, :4]
m = np.zeros_like(mask); m[max(0, y - 6):y + h + 6, max(0, x - 6):x + w + 6] = 255   # retângulo do selo + borda (a sombra/borda escura)
print('selo em', x0 + x, y0 + y, w, h, 'fundo', fundo)
full = np.zeros(im.shape[:2], np.uint8); full[y0:y1, x0:x1] = m
res = cv2.inpaint(im, full, 9, cv2.INPAINT_TELEA)
# devolve o granulado da foto na área preenchida (para não ficar "liso demais")
rng = np.random.default_rng(7)
ruido = rng.normal(0, 2.2, im.shape).astype(np.float32)
res = np.where(full[..., None] > 0, np.clip(res.astype(np.float32) + ruido, 0, 255), res).astype(np.uint8)
res = cv2.GaussianBlur(res, (0, 0), 0.6) * (full[..., None] > 0) + res * (full[..., None] == 0)
cv2.imwrite(out, res.astype(np.uint8))
a = cv2.resize(im[448:716, 1299:1478], (358, 536), interpolation=cv2.INTER_CUBIC)
b = cv2.resize(res[448:716, 1299:1478].astype(np.uint8), (358, 536), interpolation=cv2.INTER_CUBIC)
cv2.imwrite(zoom, np.hstack([a, np.full((536, 10, 3), 255, np.uint8), b]))
