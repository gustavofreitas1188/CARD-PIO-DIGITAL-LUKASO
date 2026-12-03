"""Coloca uma foto (ou o palco 3D) dentro do index.html, que continua sendo um arquivo só.

Uso:
    python3 embutir.py ../index.html foto churrasco churrasco.webp
    python3 embutir.py ../index.html 3d 3d/dist/palco3d.js

Fotos que dá para trocar: churrasco, parmegiana, porcoes, lanches, acai, drinks, cervejas, adega
e poster3d (a imagem do X-Tudo que aparece enquanto o 3D carrega ou quando o aparelho não roda 3D).
Aceita .webp, .jpg ou .png. Para o visual do site, passe a foto antes pelo recortar.py.
"""
import base64
import pathlib
import re
import sys

TIPOS = {'.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png'}
ABRE_3D = '<script type="text/plain" id="js-3d">'


def foto(s, chave, arquivo):
    arquivo = pathlib.Path(arquivo)
    tipo = TIPOS.get(arquivo.suffix.lower())
    if not tipo:
        sys.exit('Use uma imagem .webp, .jpg ou .png.')
    dado = f'data:{tipo};base64,' + base64.b64encode(arquivo.read_bytes()).decode()
    linha = re.compile(r"^(  " + re.escape(chave) + r": ')data:image/[a-z]+;base64,[A-Za-z0-9+/=]+(')", re.M)
    s, n = linha.subn(lambda m: m.group(1) + dado + m.group(2), s)
    if n != 1:
        chaves = re.findall(r"^  (\w+): 'data:image/", s, re.M)
        sys.exit(f'Não achei a foto "{chave}". Fotos do site: {", ".join(chaves)}')
    return s


def palco3d(s, arquivo):
    js = pathlib.Path(arquivo).read_text(encoding='utf-8').strip()
    if '</script' in js.lower() or '<!--' in js:
        sys.exit('O arquivo do 3D tem "</script" ou "<!--" e quebraria a página.')
    if s.count(ABRE_3D) != 1:
        sys.exit('Não achei o bloco do 3D no index.html.')
    i = s.index(ABRE_3D) + len(ABRE_3D)
    j = s.index('</script>', i)
    return s[:i] + js + s[j:]


def main():
    a = sys.argv[1:]
    if len(a) == 4 and a[1] == 'foto':
        site, _, chave, arquivo = a
        trocar = lambda s: foto(s, chave, arquivo)
    elif len(a) == 3 and a[1] == '3d':
        site, _, arquivo = a
        trocar = lambda s: palco3d(s, arquivo)
    else:
        sys.exit(__doc__)
    p = pathlib.Path(site)
    p.write_text(trocar(p.read_text(encoding='utf-8')), encoding='utf-8')
    print('ok', p, round(p.stat().st_size / 1024), 'KB')


if __name__ == '__main__':
    main()
