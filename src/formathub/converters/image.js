import { getExt } from '../utils.js';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';

// BMP 手写编码（24 位）：canvas.toBlob 不支持 image/bmp，
// 不写的话浏览器会悄悄给 PNG，下载下来是假 BMP。
function encodeBmp(imageData) {
  const { width, height, data } = imageData;
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelSize = rowSize * height;
  const fileSize = 54 + pixelSize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  bytes[0] = 0x42; bytes[1] = 0x4D; // 'BM'
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelSize, true);
  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width * 4;
    const dstRow = 54 + y * rowSize;
    for (let x = 0; x < width; x++) {
      const s = srcRow + x * 4;
      const d = dstRow + x * 3;
      bytes[d] = data[s + 2];
      bytes[d + 1] = data[s + 1];
      bytes[d + 2] = data[s];
    }
  }
  return new Blob([buffer], { type: 'image/bmp' });
}

async function loadSvgImage(file) {
  const text = await file.text();
  const blob = new Blob([text], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('这个 SVG 解析失败，文件可能已损坏'));
      img.src = url;
    });
    let w = img.naturalWidth || 0;
    let h = img.naturalHeight || 0;
    if (!w || !h) {
      const m = text.match(/viewBox\s*=\s*["']\s*[\d.+-]+\s+[\d.+-]+\s+([\d.]+)\s+([\d.]+)/);
      if (m) { w = Math.round(parseFloat(m[1])); h = Math.round(parseFloat(m[2])); }
    }
    return { img, width: w || 800, height: h || 600 };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function convImage(file, target, opts = {}) {
  const ext = getExt(file.name);
  const rawQ = opts.quality != null ? opts.quality : 92;
  const quality = Math.min(1, Math.max(0, rawQ > 1 ? rawQ / 100 : rawQ));
  const maxW = opts.width || null;
  const maxH = opts.height || null;
  const rotate = opts.rotate || 0;

  let img, srcW, srcH;
  if (ext === 'svg') {
    if (target === 'svg') return file;
    const loaded = await loadSvgImage(file);
    img = loaded.img; srcW = loaded.width; srcH = loaded.height;
  } else {
    img = await createImageBitmap(file);
    srcW = img.width; srcH = img.height;
  }

  // 先算缩放后的绘制尺寸（旋转前），画布尺寸再按旋转交换。
  // 以前旋转时把交换后的画布宽高当绘制宽高，非正方形图会被拉变形/裁掉。
  let dw = srcW;
  let dh = srcH;
  if (maxW && dw > maxW) { dh = Math.round(dh * maxW / dw); dw = maxW; }
  if (maxH && dh > maxH) { dw = Math.round(dw * maxH / dh); dh = maxH; }
  const swapped = rotate === 90 || rotate === 270;
  const canvas = document.createElement('canvas');
  canvas.width = swapped ? dh : dw;
  canvas.height = swapped ? dw : dh;
  const ctx = canvas.getContext('2d');
  const keepAlpha = target === 'png' || target === 'webp' || target === 'avif';
  if (!keepAlpha) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  applyTransform(ctx, canvas.width, canvas.height, rotate);
  ctx.drawImage(img, 0, 0, dw, dh);
  if (img.close) img.close();

  // GIF：canvas.toBlob 不支持 image/gif，用 gifenc 编一帧静态 GIF（动图只留第一帧）
  if (target === 'gif') {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const palette = quantize(imageData.data, 256);
    const index = applyPalette(imageData.data, palette);
    const gif = GIFEncoder();
    gif.writeFrame(index, canvas.width, canvas.height, { palette, first: true });
    gif.finish();
    return new Blob([gif.bytes()], { type: 'image/gif' });
  }

  if (target === 'bmp') {
    return encodeBmp(ctx.getImageData(0, 0, canvas.width, canvas.height));
  }

  const mime = target === 'jpg' ? 'image/jpeg' : 'image/' + target;
  const out = await new Promise(r => canvas.toBlob(r, mime, quality));
  // 不支持的格式浏览器会悄悄回退成 PNG：查类型，不产出假文件
  if (!out || out.type !== mime) {
    throw new Error('这个浏览器不支持导出 ' + target.toUpperCase() + '，换 PNG 或 WebP 试试');
  }
  return out;
}

function applyTransform(ctx, w, h, rotate) {
  if (rotate === 90) { ctx.translate(w, 0); ctx.rotate(Math.PI / 2); }
  else if (rotate === 180) { ctx.translate(w, h); ctx.rotate(Math.PI); }
  else if (rotate === 270) { ctx.translate(0, h); ctx.rotate(-Math.PI / 2); }
}
