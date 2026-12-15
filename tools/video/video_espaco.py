# Monta o vídeo vertical do escritório (seção de contato) a partir dos clipes do iPhone (4K HDR):
# corta os trechos, converte o HDR para cor normal, junta com fusões curtas, tira o som e os metadados.
import sys, subprocess, os, tempfile, shutil
import imageio_ffmpeg
F = imageio_ffmpeg.get_ffmpeg_exe()
D, OUT, crf = sys.argv[1], sys.argv[2], sys.argv[3]
W = int(sys.argv[4]) if len(sys.argv) > 4 else 540; H, T = W * 16 // 9, 0.5   # tamanho final e duração de cada fusão
CLIPES = [                          # arquivo, início, duração (s): o caminho do cliente
    ('IMG_1301.mov', 0.2, 3.2),     # fachada
    ('IMG_2357.mov', 0.4, 2.6),     # letreiro de bronze no muro
    ('IMG_2367.MOV', 1.0, 3.0),     # porta de entrada
    ('IMG_1303 2.MOV', 0.3, 3.0),   # recepção
    ('IMG_2645.MOV', 2.0, 3.0),     # letreiro iluminado
    ('IMG_2281.MOV', 0.5, 3.0),     # sala de reunião
]
COR = (f'zscale=w={W}:h={H}:tin=arib-std-b67:min=bt2020nc:pin=bt2020:rin=tv:t=linear:npl=100,format=gbrpf32le,'
       'zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p')
# a sala de reunião passa antes pelo retoque (selo branco na tela da TV), quadro a quadro, em PNG
RETOCAR = {'IMG_2281.MOV'}
tmp = tempfile.mkdtemp(prefix='video-espaco-')
args = [F, '-hide_banner', '-loglevel', 'error', '-y']
for f, a, d in CLIPES:
    if f in RETOCAR:
        pasta = os.path.join(tmp, f.split('.')[0]); os.makedirs(pasta)
        subprocess.run([F, '-hide_banner', '-loglevel', 'error', '-ss', str(a), '-t', str(d), '-i', os.path.join(D, f),
                        '-vf', f'fps=30,{COR}', os.path.join(pasta, '%04d.png')], check=True)
        subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'retoque_tv_video.py'), pasta], check=True)
        args += ['-framerate', '30', '-i', os.path.join(pasta, '%04d.png')]
    else:
        args += ['-ss', str(a), '-t', str(d), '-i', os.path.join(D, f)]
g, off, prev = [], 0.0, '[v0]'
for i, (f, a, d) in enumerate(CLIPES):
    cor = 'format=yuv420p' if f in RETOCAR else f'fps=30,{COR}'
    g.append(f'[{i}:v]{cor},setsar=1,settb=AVTB,setpts=PTS-STARTPTS[v{i}]')
for i in range(1, len(CLIPES)):
    off += CLIPES[i - 1][2] - T
    out = f'[x{i}]'
    g.append(f'{prev}[v{i}]xfade=transition=fade:duration={T}:offset={off:.2f}{out}')
    prev = out
args += ['-filter_complex', ';'.join(g), '-map', prev, '-an', '-map_metadata', '-1', '-map_chapters', '-1',
         '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-profile:v', 'high', '-level', '4.0',
         '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
         '-movflags', '+faststart', OUT]
subprocess.run(args, check=True)
shutil.rmtree(tmp, ignore_errors=True)
total = sum(d for _, _, d in CLIPES) - T * (len(CLIPES) - 1)
print(OUT, f'{total:.1f}s', os.path.getsize(OUT) // 1024, 'KB')
