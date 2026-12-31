#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把生日贺卡用的照片生成成内嵌 base64 副本（assets/js/photo-data.js）。

为什么要这一步：
    直接双击 index.html 打开时（file:// 协议），浏览器会把磁盘里的图片当成
    跨源资源，画布被「污染」后无法导出 PNG，贺卡就存不下来。
    页面在 file:// 模式下会自动改用这个内嵌副本，从而保证「保存生日回忆」可用。

什么时候需要重跑：
    换了 assets/images/08-photo.jpg 之后，如果还要用「双击打开」的方式，
    就重跑一次本脚本，让内嵌副本与新照片保持一致。

用法：
    python3 tools/embed-photo.py
    （需要 Pillow：pip install pillow）
"""

import base64
import io
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'images', '08-photo.jpg')
OUT = os.path.join(ROOT, 'assets', 'js', 'photo-data.js')
MAX_W = 820          # 贺卡里照片区域约 348×441（导出 2 倍），820 足够清晰
QUALITY = 88

HEADER = """/* 照片内嵌副本（base64 data URI）
   本地文件模式（file://）下，浏览器会把磁盘图片视为跨源，画布被污染后无法导出。
   因此这里内嵌一份照片副本：file:// 打开时自动改用它，保证生日贺卡可以保存。
   换照片后可用 tools/embed-photo.py 重新生成。 */
window.TT_PHOTO_DATA = "%s";
"""


def main():
    if not os.path.exists(SRC):
        raise SystemExit('找不到照片：' + SRC)
    im = Image.open(SRC).convert('RGB')
    if im.width > MAX_W:
        im = im.resize((MAX_W, round(im.height * MAX_W / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, format='JPEG', quality=QUALITY, optimize=True, progressive=True)
    b64 = base64.b64encode(buf.getvalue()).decode('ascii')
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(HEADER % ('data:image/jpeg;base64,' + b64))
    print('已生成：%s（%d KB 内嵌数据）' % (OUT, len(b64) // 1024))


if __name__ == '__main__':
    main()