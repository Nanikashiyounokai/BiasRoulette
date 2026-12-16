#!/usr/bin/env python3
"""見出し入りの 6.9" スクショ（1320x2868）から、ホームボタン搭載 iPhone 用の 16:9 版を作る。

使い方: python3 -I to_16x9.py <入力ディレクトリ> <出力ディレクトリ> [W H]
既定は 5.5" の 1242x2208。App Store Connect では 5.5" の枠に入れると 4.7"（iPhone SE など）にも使われる。

元の画像を高さに合わせて縮小し、左右の余白は元画像の左端・右端の列を伸ばして埋める。
背景は縦方向だけのグラデーションなので、継ぎ目は出ない（カードと見出しは中央 86% に収まっている）。
"""
import glob
import os
import sys

from PIL import Image


def convert(src, dst, W, H):
    im = Image.open(src).convert('RGB')
    w = round(im.width * H / im.height)
    im = im.resize((w, H), Image.LANCZOS)
    out = Image.new('RGB', (W, H))
    x0 = (W - w) // 2
    out.paste(im.crop((0, 0, 1, H)).resize((x0, H)), (0, 0))
    out.paste(im.crop((w - 1, 0, w, H)).resize((W - x0 - w, H)), (x0 + w, 0))
    out.paste(im, (x0, 0))
    out.save(dst, optimize=True)


def main():
    src_dir, out_dir = sys.argv[1], sys.argv[2]
    W, H = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (1242, 2208)
    os.makedirs(out_dir, exist_ok=True)
    for p in sorted(glob.glob(os.path.join(src_dir, '*.png'))):
        convert(p, os.path.join(out_dir, os.path.basename(p)), W, H)
        print('wrote', os.path.join(out_dir, os.path.basename(p)))


if __name__ == '__main__':
    main()
