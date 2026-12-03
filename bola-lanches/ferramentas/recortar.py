"""Recorta um prato da foto e deixa no padrão do site: fundo transparente, luz mais clara e sombra suave.

Uso:
    pip install "rembg[cpu]" pymatting scipy pillow
    python3 recortar.py foto.jpg saida.webp
    python3 recortar.py foto.jpg saida.webp --so-maior    # guarda só o objeto principal (tira colher, talher solto etc.)
    python3 recortar.py foto.jpg saida.webp --leve        # modelo menor, para computador com pouca memória

Na primeira vez, o modelo de recorte (BiRefNet, ~1 GB; ~220 MB no modo --leve) é baixado sozinho.
Depois, coloque no site com o embutir.py, por exemplo:
    python3 embutir.py ../index.html foto churrasco saida.webp
"""
import argparse
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage


def limpar(a, so_maior):
    bin_ = a > .5
    lab, k = ndimage.label(bin_)
    if k == 0:
        return a
    areas = ndimage.sum(bin_, lab, range(1, k + 1))
    maior = areas.max()
    manter = [i + 1 for i, ar in enumerate(areas) if (ar == maior if so_maior else ar > maior * .03)]
    return a * ndimage.binary_dilation(np.isin(lab, manter), iterations=6)


def srgb2lin(c):
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def lin2srgb(c):
    c = np.clip(c, 0, None)
    return np.where(c <= .0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - .055)


def clarear(rgb, ev=.75, wb=(.95, 1.0, 1.07), sat=1.06):
    """Mais luz nas sombras e um branco menos amarelado, sem estourar o claro."""
    lin = srgb2lin(rgb) * (2 ** ev) * np.array(wb)
    lin = lin * (1 + lin / 2.2 ** 2) / (1 + lin)
    out = lin2srgb(lin)
    lum = (out * [.2126, .7152, .0722]).sum(-1, keepdims=True)
    return np.clip(lum + (out - lum) * sat, 0, 1)


def sombra(W, H, obj, ox, oy, cor=(40, 26, 6), forca=.4):
    a = np.asarray(obj.split()[-1]).astype(np.float32) / 255
    s = Image.new('L', (W, H), 0)
    sil = Image.fromarray((a * 255).astype(np.uint8)).resize((obj.width, max(1, int(obj.height * .18))))
    s.paste(sil, (ox, oy + obj.height - int(obj.height * .14)), sil)
    s = s.filter(ImageFilter.GaussianBlur(max(6, obj.width * .025)))
    e = Image.new('L', (W, H), 0)
    cx, base = ox + obj.width / 2, oy + obj.height
    ImageDraw.Draw(e).ellipse([cx - obj.width * .44, base - obj.width * .045, cx + obj.width * .44, base + obj.width * .03], fill=150)
    e = e.filter(ImageFilter.GaussianBlur(obj.width * .045))
    m = np.maximum(np.asarray(s, np.float32) * .55, np.asarray(e, np.float32)) / 255 * forca
    sh = Image.new('RGBA', (W, H), cor + (0,))
    sh.putalpha(Image.fromarray((m * 255).astype(np.uint8)))
    return sh


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('foto')
    ap.add_argument('saida')
    ap.add_argument('--so-maior', action='store_true')
    ap.add_argument('--leve', action='store_true')
    ap.add_argument('--tamanho', type=int, default=640)
    args = ap.parse_args()

    from rembg import new_session, remove
    from pymatting import estimate_foreground_ml

    im = Image.open(args.foto).convert('RGB')
    mascara = remove(im, session=new_session('birefnet-general-lite' if args.leve else 'birefnet-general'), only_mask=True)
    rgb = np.asarray(im).astype(np.float64) / 255
    a = np.asarray(mascara.convert('L')).astype(np.float64) / 255
    a = np.clip((limpar(a, args.so_maior) - .04) / .92, 0, 1)
    fg = clarear(estimate_foreground_ml(rgb, a))
    ys, xs = np.where(a > .02)
    rgba = np.dstack([fg, a])[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    obj = Image.fromarray((rgba * 255 + .5).astype(np.uint8), 'RGBA')
    k = min(1, args.tamanho / max(obj.size))
    obj = obj.resize((round(obj.width * k), round(obj.height * k)), Image.LANCZOS)
    mx, mt, mb = round(obj.width * .07), round(obj.height * .05), round(obj.height * .12)
    W, H = obj.width + 2 * mx, obj.height + mt + mb
    tela = Image.alpha_composite(Image.new('RGBA', (W, H), (0, 0, 0, 0)), sombra(W, H, obj, mx, mt))
    tela.alpha_composite(obj, (mx, mt))
    tela.save(args.saida, 'WEBP', quality=80, method=6, alpha_quality=90)
    print('ok', args.saida, tela.size)


if __name__ == '__main__':
    main()
