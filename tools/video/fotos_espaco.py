# Converte as fotos novas do percurso (HEIC do iPhone) em WebP 16:9, sem os dados EXIF (GPS).
# Atenção: a foto da sala de reunião (IMG_2168) foi retocada antes (retoque_tv_foto.py: tira o selo da TV);
# ao gerar de novo, retoque o PNG e redimensione a partir dele.
import sys, os
from PIL import Image, ImageOps, ImageEnhance
import pillow_heif
pillow_heif.register_heif_opener()
D, O, modo = sys.argv[1], sys.argv[2], sys.argv[3]
# arquivo -> (nome no site, fração vertical do corte 0=topo 1=base)
FOTOS = {'IMG_1970.HEIC': ('percurso-recepcao-2', float(sys.argv[4]) if len(sys.argv) > 4 else 0.5),
         'IMG_2168.heic': ('percurso-reuniao', float(sys.argv[5]) if len(sys.argv) > 5 else 0.5)}
for f, (nome, fy) in FOTOS.items():
    im = ImageOps.exif_transpose(Image.open(os.path.join(D, f))).convert('RGB')
    w, h = im.size; ch = round(w * 9 / 16)
    top = round((h - ch) * fy) if h > ch else 0
    im = im.crop((0, top, w, top + min(ch, h)))
    for lw in ((900, 1600) if modo == 'final' else (900,)):
        r = im.resize((lw, round(lw * 9 / 16)), Image.LANCZOS)
        out = os.path.join(O, f'{nome}-{lw}.webp')
        r.save(out, 'WEBP', quality=80 if lw == 1600 else 78, method=6)   # sem exif=: o GPS não vai junto
        print(out, r.size, os.path.getsize(out) // 1024, 'KB')
