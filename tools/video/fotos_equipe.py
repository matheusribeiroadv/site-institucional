# Fotos da equipe para o carrossel "Quem somos" (public/assets/img/equipe/).
# Recorta cada foto tratada (versão stories 9x16) pela posição do rosto, para todos ficarem
# com o mesmo enquadramento das fotos antigas: rosto com ~17% da altura, centro a ~34% do topo.
# Saída: 788x1400 WebP. Nomes novos a cada troca (as imagens ficam 30 dias em cache).
#
# uso: python tools/video/fotos_equipe.py <pasta Tratadas> <modelo yunet.onnx> [arquivo de saída ...]
#   sem a lista final, refaz todas; com ela, só as indicadas (ex.: everton-2.webp)
#   modelo: face_detection_yunet_2023mar.onnx (github.com/opencv/opencv_zoo)
import sys, glob
import cv2, numpy as np
from PIL import Image

PASTA, MODELO = sys.argv[1], sys.argv[2]
SAIDA = "public/assets/img/equipe"
W_OUT, H_OUT = 788, 1400
FACE_H, FACE_CY = 0.17, 0.34

# (pasta, foto, arquivo de saída)
FOTOS = [
    ("Lorena", "2996", "lorena.webp"),
    ("Dr.Mike", "2915", "mike-2.webp"),
    ("Dr.Vitor", "3006", "vitor-2.webp"),
    ("Dr.Ghilherme", "2902", "guilherme-2.webp"),
    ("Dr.Mayson", "2927", "mayson-2.webp"),
    ("Nader", "2942", "nader.webp"),
    ("Caio", "2904", "caio.webp"),
    ("weverton", "2957", "everton-2.webp"),
    ("F*bio", "2936", "fabio.webp"),   # pasta "Fábio" (acento decomposto no nome)
]

def rosto(img):
    a = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
    s = 900 / a.shape[0]
    b = cv2.resize(a, None, fx=s, fy=s)
    det = cv2.FaceDetectorYN.create(MODELO, "", (b.shape[1], b.shape[0]), 0.7)
    _, f = det.detect(b)
    x, y, w, h = max(f, key=lambda r: r[2] * r[3])[:4] / s
    return x + w / 2, y + h / 2, h

for pasta, n, nome in FOTOS:
    if sys.argv[3:] and nome not in sys.argv[3:]:
        continue
    arq = glob.glob(f"{PASTA}/{pasta}/IMG_{n}_stories_9x16.jpg")[0]
    img = Image.open(arq).convert("RGB")
    W, H = img.size
    cx, cy, fh = rosto(img)
    hc = min(H, fh / FACE_H)              # altura do recorte
    wc = hc * W_OUT / H_OUT
    if wc > W:
        wc = W; hc = wc * H_OUT / W_OUT
    left = min(max(cx - wc / 2, 0), W - wc)
    top = min(max(cy - FACE_CY * hc, 0), H - hc)
    out = img.crop((round(left), round(top), round(left + wc), round(top + hc))).resize((W_OUT, H_OUT), Image.LANCZOS)
    out.save(f"{SAIDA}/{nome}", "WEBP", quality=80, method=6)
    print(f"{nome}: recorte {round(wc)}x{round(hc)} em ({round(left)},{round(top)})")
