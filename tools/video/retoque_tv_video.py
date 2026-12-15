# Retoque do vídeo: tira o selo branco da tela da TV em cada quadro do trecho da sala de reunião.
# O selo é uma mancha clara pequena, mais alta que larga, cercada pela tela escura: acha essa mancha
# na metade de cima do quadro e preenche com a tela ao redor. uso: python retoque_tv_video.py <pasta com os PNG>
import sys, os, cv2, numpy as np
pasta = sys.argv[1]
achados, faltou = 0, []
quadros = sorted(f for f in os.listdir(pasta) if f.endswith('.png'))
for f in quadros:
    p = os.path.join(pasta, f)
    im = cv2.imread(p)
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    cima = g[:int(g.shape[0] * 0.45)]
    claro = (cima > 150).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(claro)
    mask = np.zeros(g.shape, np.uint8)
    for j in range(1, n):
        x, y, w, h, area = st[j]
        if not (8 <= area <= 250 and h >= 1.3 * w and h <= 30): continue
        anel = g[max(0, y - 4):y + h + 4, max(0, x - 4):x + w + 4].copy()
        anel[4:4 + h, 4:4 + w] = 0
        borda = anel[anel > 0] if (anel > 0).any() else np.array([255])
        if np.median(borda) < 75:                       # cercado de tela escura: é o selo
            mask[max(0, y - 3):y + h + 3, max(0, x - 3):x + w + 3] = 255
    if mask.any():
        achados += 1
        cv2.imwrite(p, cv2.inpaint(im, mask, 5, cv2.INPAINT_TELEA))
    else:
        faltou.append(f)
print(f'selo retocado em {achados} de {len(quadros)} quadros' + (f'; sem selo achado: {faltou}' if faltou else ''))
