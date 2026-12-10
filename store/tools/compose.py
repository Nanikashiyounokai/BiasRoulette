#!/usr/bin/env python3
"""ストア掲載用スクショの合成。生のスクショに見出しを載せ、提出サイズで書き出す。

使い方: python3 -I compose.py <raw_dir> <out_dir> <W> <H>
raw_dir には 01..06 の生スクショ（<n>_*.png）を置く。
"""
import os
import sys
import glob

from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONT = '/System/Library/Fonts/ヒラギノ角ゴシック W6.ttc'
FONT_M = '/System/Library/Fonts/ヒラギノ角ゴシック W5.ttc'

BG_TOP = (255, 247, 238)
BG_BOT = (253, 226, 199)
INK = (56, 38, 28)
ACCENT = (221, 114, 38)
WHITE = (255, 255, 255)

# <> で囲んだ部分をアクセント色にする
SHOTS = [
    dict(key='01_concept', raw='1',
         lines=['見た目は公平。', '当たりは<思いどおり>。']),
    dict(key='02_hidden_odds', raw='2',
         lines=['盤面はそのまま。', '<裏の確率>だけ変える'],
         crop_frac=[0.0, 0.105, 1.0, 0.975], shot_w=0.90,
         crop_android=[0.0, 0.336, 1.0, 1.0]),
    dict(key='03_toggle', raw='3',
         lines=['「それ本当に公平？」', '<長押し>でその場でOFF'],
         callout=True),
    dict(key='04_templates', raw='4',
         lines=['テンプレートを選ぶだけ', '<罰ゲーム>も<順番決め>も']),
    dict(key='05_elimination', raw='5',
         lines=['当たった人から外していく', '<順番決め・席替え>に']),
    dict(key='06_discreet', raw='6',
         lines=['アプリの中の「偏り」を', 'まるごと<隠せる>'],
         # Android はホーム画面のアプリ名とアイコンも変えられる（iOS は不可）
         lines_android=['ホーム画面の名前も', 'アイコンも<目立たなく>'],
         crop_android=[0.0, 0.26, 1.0, 1.0]),
]

# Android のスクショはステータスバー（エミュレータの表示が乱れる）を切り落として使う
ANDROID_CROP = [0.0, 0.045, 1.0, 1.0]


def parse(line):
    """'あ<い>う' -> [('あ',False),('い',True),('う',False)]"""
    out, buf, acc = [], '', False
    for ch in line:
        if ch == '<':
            if buf:
                out.append((buf, acc))
            buf, acc = '', True
        elif ch == '>':
            if buf:
                out.append((buf, acc))
            buf, acc = '', False
        else:
            buf += ch
    if buf:
        out.append((buf, acc))
    return out


def fit_font(path, parts_lines, maxw, start):
    """全行が maxw に収まる最大サイズを返す"""
    size = start
    while size > 12:
        f = ImageFont.truetype(path, size)
        if all(sum(f.getlength(t) for t, _ in parse(l)) <= maxw for l in parts_lines):
            return f
        size -= 2
    return ImageFont.truetype(path, 12)


def gradient(W, H):
    bg = Image.new('RGB', (1, H))
    d = ImageDraw.Draw(bg)
    for y in range(H):
        t = y / max(H - 1, 1)
        d.point((0, y), tuple(int(a + (b - a) * t) for a, b in zip(BG_TOP, BG_BOT)))
    return bg.resize((W, H))


def rounded(im, r):
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, im.width - 1, im.height - 1], r, fill=255)
    out = im.convert('RGBA')
    out.putalpha(mask)
    return out


def draw_caption(canvas, lines, W, H):
    d = ImageDraw.Draw(canvas)
    maxw = int(W * 0.84)
    f = fit_font(FONT, lines, maxw, int(W * 0.082))
    lh = int(f.size * 1.34)
    y = int(H * 0.055)
    for line in lines:
        parts = parse(line)
        total = sum(f.getlength(t) for t, _ in parts)
        x = (W - total) / 2
        for text, acc in parts:
            d.text((x, y), text, font=f, fill=ACCENT if acc else INK)
            x += f.getlength(text)
        y += lh
    return y


PAD_CROP = [0.0, 0.0, 1.0, 0.72]


def paste_shot(canvas, raw, W, H, spec, cap_bottom=0, contain=False, android=False):
    im = Image.open(raw).convert('RGB')
    if android:
        # 画面下のジェスチャーバー（システムの表示）をアプリの背景色で塗る
        bar = int(im.height * 0.022)
        ImageDraw.Draw(im).rectangle([0, im.height - bar, im.width, im.height],
                                     fill=im.getpixel((8, im.height - bar - 4)))
    cf = PAD_CROP if contain else (spec.get('crop_android', ANDROID_CROP) if android else spec.get('crop_frac'))
    if cf:
        im = im.crop((int(im.width * cf[0]), int(im.height * cf[1]),
                      int(im.width * cf[2]), int(im.height * cf[3])))
    if contain:
        # iPad は画面下半分が空くので、カードを下まで伸ばさず余白を揃えて収める
        m = int(H * 0.05)
        y0 = max(cap_bottom + m, int(H * 0.24))
        th = H - y0 - m
        tw = int(im.width * th / im.height)
        if tw > W * 0.90:
            tw = int(W * 0.90)
            th = int(im.height * tw / im.width)
            y0 = cap_bottom + (H - cap_bottom - th) // 2
    else:
        tw = int(W * spec.get('shot_w', 0.82))
        th = int(im.height * tw / im.width)
        y0 = int(H * 0.235)
    im = im.resize((tw, th), Image.LANCZOS)
    r = int(tw * 0.055)
    card = rounded(im, r)

    x0 = (W - tw) // 2

    shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle([x0, y0 + int(H * 0.008), x0 + tw, y0 + th], r,
                         fill=(120, 72, 36, 90))
    shadow = shadow.filter(ImageFilter.GaussianBlur(int(W * 0.018)))
    canvas.alpha_composite(shadow)
    canvas.alpha_composite(card, (x0, y0))
    return x0, y0, tw, th


def make_callout(canvas, raw_on, raw_off, W, H, box, y=None, scale=1.38):
    """ON / OFF のタイトル部分を拡大して並べ、違いが分かるようにする"""
    crops = []
    for path in (raw_on, raw_off):
        c = Image.open(path).convert('RGB').crop(tuple(box))
        crops.append(c.resize((int(c.width * scale), int(c.height * scale)), Image.LANCZOS))

    gap = int(W * 0.055)
    pad = int(W * 0.035)
    cw = sum(c.width for c in crops) + gap
    ch = max(c.height for c in crops)
    lab_f = ImageFont.truetype(FONT_M, int(W * 0.032))
    lab_h = int(lab_f.size * 1.5)

    bw, bh = cw + pad * 2, ch + lab_h + pad * 2
    box = Image.new('RGBA', (bw, bh), (0, 0, 0, 0))
    bd = ImageDraw.Draw(box)
    bd.rounded_rectangle([0, 0, bw - 1, bh - 1], int(W * 0.028),
                         fill=WHITE + (252,), outline=ACCENT, width=max(2, int(W * 0.004)))

    x = pad
    centers = []
    for c in crops:
        box.paste(c, (x, pad))
        centers.append(x + c.width // 2)
        x += c.width + gap

    # 矢印
    ay = pad + ch // 2
    ax0, ax1 = centers[0] + crops[0].width // 2 + int(gap * 0.18), centers[1] - crops[1].width // 2 - int(gap * 0.18)
    bd.line([(ax0, ay), (ax1 - int(gap * 0.3), ay)], fill=ACCENT, width=max(2, int(W * 0.005)))
    bd.polygon([(ax1, ay), (ax1 - int(gap * 0.36), ay - int(gap * 0.2)),
                (ax1 - int(gap * 0.36), ay + int(gap * 0.2))], fill=ACCENT)

    for cx, lab in zip(centers, ('裏設定 ON', 'OFF')):
        w = bd.textlength(lab, font=lab_f)
        bd.text((cx - w / 2, pad + ch + int(lab_h * 0.15)), lab, font=lab_f, fill=INK)

    if bw > W * 0.94:
        s = (W * 0.94) / bw
        box = box.resize((int(bw * s), int(bh * s)), Image.LANCZOS)

    canvas.alpha_composite(box, ((W - box.width) // 2, int(H * 0.62) if y is None else y))


def main():
    raw_dir, out_dir, W, H = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
    mode = sys.argv[5] if len(sys.argv) > 5 else ''
    contain = mode == 'contain'
    android = mode == 'android'
    os.makedirs(out_dir, exist_ok=True)
    # 「ON の見出し」「OFF の見出し」を切り出す枠（1 枚の生スクショ内の座標）
    box = None
    bp = os.path.join(raw_dir, 'callout_box.txt')
    if os.path.exists(bp):
        box = [int(v) for v in open(bp).read().split()]

    for spec in SHOTS:
        hits = sorted(glob.glob(os.path.join(raw_dir, spec['raw'] + '_*.png')))
        if not hits:
            print('skip (no raw):', spec['key'])
            continue
        raw = hits[0]
        canvas = gradient(W, H).convert('RGBA')
        lines = spec.get('lines_android', spec['lines']) if android else spec['lines']
        cap_bottom = draw_caption(canvas, lines, W, H)
        x0, y0, tw, th = paste_shot(canvas, raw, W, H, spec, cap_bottom, contain, android)
        if spec.get('callout') and box:
            on = sorted(glob.glob(os.path.join(raw_dir, '1_*.png')))[0]
            make_callout(canvas, on, raw, W, H, box,
                         y=y0 + int(th * 0.48) if contain else int(H * 0.62),
                         scale=3.0 if contain else 1.38)
        out = os.path.join(out_dir, spec['key'] + '.png')
        canvas.convert('RGB').save(out)
        print('wrote', out)


if __name__ == '__main__':
    main()
