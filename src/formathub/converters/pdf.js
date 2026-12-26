import { readAB } from '../utils.js';
import { CHINESE_FONT_URL, QPDF_JS_URL, QPDF_WASM_URL } from '../libUrls.js';

// 缓存中文字体字节
let cachedFontBytes = null;

async function loadChineseFont() {
  if (cachedFontBytes) return cachedFontBytes;
  const res = await fetch(CHINESE_FONT_URL);
  if (!res.ok) throw new Error('中文字体加载失败（' + res.status + '）');
  cachedFontBytes = await res.arrayBuffer();
  return cachedFontBytes;
}

/**
 * 解析页码范围字符串
 * @param {string} rangeStr - 如 "1-5, 8, 10-12"
 * @param {number} totalPages - PDF 总页数
 * @returns {number[]} 页码数组（1-based）
 */
export function parsePageRange(rangeStr, totalPages) {
  const pages = new Set();
  const parts = rangeStr.split(/[,，]/).map(s => s.trim()).filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [start, end] = part.split('-').map(s => parseInt(s.trim(), 10));
      if (!isNaN(start) && !isNaN(end)) {
        const s = Math.max(1, start);
        const e = Math.min(totalPages, end);
        for (let i = s; i <= e; i++) pages.add(i);
      }
    } else {
      const p = parseInt(part, 10);
      if (!isNaN(p) && p >= 1 && p <= totalPages) pages.add(p);
    }
  }

  return Array.from(pages).sort((a, b) => a - b);
}

/**
 * PDF 拆分
 */
async function loadPdfFriendly(file) {
  const { PDFDocument } = window.PDFLib;
  const ab = await readAB(file);
  try {
    return await PDFDocument.load(ab);
  } catch (e) {
    if (/encrypt/i.test(String(e && e.message))) {
      throw new Error('这个 PDF 带密码保护，先用「删除密码」去掉密码再操作');
    }
    throw new Error('这个 PDF 打不开，可能已损坏');
  }
}

export async function splitPDF(file, rangeStr) {
  const { PDFDocument } = window.PDFLib;
  const pdfDoc = await loadPdfFriendly(file);
  const totalPages = pdfDoc.getPageCount();
  const pages = parsePageRange(rangeStr, totalPages);

  if (pages.length === 0) {
    throw new Error('页码范围无效');
  }

  const newPdf = await PDFDocument.create();
  const copiedPages = await newPdf.copyPages(pdfDoc, pages.map(p => p - 1));
  for (const page of copiedPages) {
    newPdf.addPage(page);
  }

  const bytes = await newPdf.save();
  return new Blob([bytes], { type: 'application/pdf' });
}

/**
 * PDF 合并
 */
export async function mergePDF(files, order) {
  const { PDFDocument } = window.PDFLib;
  const merged = await PDFDocument.create();
  let totalPages = 0;

  for (const idx of order) {
    const file = files[idx];
    const pdf = await loadPdfFriendly(file);
    totalPages += pdf.getPageCount();
    const pages = await merged.copyPages(pdf, pdf.getPageIndices());
    for (const page of pages) {
      merged.addPage(page);
    }
  }

  const bytes = await merged.save();
  return { blob: new Blob([bytes], { type: 'application/pdf' }), totalPages };
}

/**
 * PDF 水印（嵌入中文字体 + fontkit 注册）
 */
export async function watermarkPDF(file, opts) {
  const { PDFDocument, rgb, degrees } = window.PDFLib;
  const { text, fontSize, opacity, position, rotation } = opts;
  const pdfDoc = await loadPdfFriendly(file);
  const pages = pdfDoc.getPages();

  if (pages.length === 0) throw new Error('PDF 没有页面');

  // 加载并嵌入中文字体（必须注册 fontkit）
  const fontBytes = await loadChineseFont();
  if (window.fontkit) {
    pdfDoc.registerFontkit(window.fontkit);
  }
  const customFont = await pdfDoc.embedFont(fontBytes);

  const size = parseInt(fontSize, 10) || 24;
  let textWidth = 0;
  try { textWidth = customFont.widthOfTextAtSize(text, size); } catch { textWidth = text.length * size; }
  for (const page of pages) {
    const pw = page.getWidth();
    const ph = page.getHeight();
    const [vAlign, hAlign] = (position || 'center').split('-');
    const x = hAlign === 'left' ? 60
      : hAlign === 'right' ? pw - 60 - textWidth
      : (pw - textWidth) / 2;
    const y = vAlign === 'top' ? ph - 40
      : vAlign === 'bottom' ? 40
      : ph / 2;
    page.drawText(text, {
      font: customFont,
      x,
      y,
      size,
      opacity: parseFloat(opacity),
      rotate: degrees(parseInt(rotation, 10) || 0),
      color: rgb(0.5, 0.5, 0.5),
    });
  }

  const bytes = await pdfDoc.save();
  return new Blob([bytes], { type: 'application/pdf' });
}

/**
 * PDF 密码保护（真加密）
 * pdf-lib 本身不能加密，这里按需加载 qpdf 的 WebAssembly 版（约 1.3MB，
 * 已打包进产物，只在点加密时才加载脚本与 wasm，不进首屏），用 AES-256 给文件上锁。
 * 输出文件带 /Encrypt，阅读器打开时会要求输入密码。
 */
let qpdfScriptPromise = null;
let qpdfWasmBinaryPromise = null;

// wasm 先由 JS fetch 成二进制再交给工厂（照 Draco 样板）：WebView 本地服务对 .wasm
// 的 MIME 不一定是 application/wasm，绕开 instantiateStreaming 的 MIME 检查也更稳
function loadQpdfWasmBinary() {
  if (!qpdfWasmBinaryPromise) {
    qpdfWasmBinaryPromise = fetch(QPDF_WASM_URL).then(r => {
      if (!r.ok) throw new Error('qpdf 加密库加载失败，请重试');
      return r.arrayBuffer();
    }).catch(e => { qpdfWasmBinaryPromise = null; throw e; });
  }
  return qpdfWasmBinaryPromise;
}

function loadQpdfScript() {
  if (typeof window !== 'undefined' && typeof window.Module === 'function') return Promise.resolve();
  if (qpdfScriptPromise) return qpdfScriptPromise;
  qpdfScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = QPDF_JS_URL;
    script.onload = () => resolve();
    script.onerror = () => { qpdfScriptPromise = null; reject(new Error('qpdf 加密库加载失败，请重试')); };
    document.head.appendChild(script);
  });
  return qpdfScriptPromise;
}

export async function encryptPDF(file, password) {
  if (!password) throw new Error('请输入密码');
  await loadQpdfScript();
  const factory = window.Module;
  if (typeof factory !== 'function') throw new Error('qpdf 加密库加载失败，请重试');
  const qpdf = await factory({ wasmBinary: await loadQpdfWasmBinary() });
  const ab = await readAB(file);
  qpdf.FS.writeFile('/input.pdf', new Uint8Array(ab));
  const code = qpdf.callMain(['/input.pdf', '--encrypt', password, password, '256', '--', '/output.pdf']);
  let out = null;
  try { out = qpdf.FS.readFile('/output.pdf'); } catch { }
  if (!out || !out.length) {
    throw new Error(code === 2 ? '加密失败：这个 PDF 可能已损坏或本身已加密' : '加密失败（qpdf 返回 ' + code + '）');
  }
  const tailText = new TextDecoder('latin1').decode(out.slice(Math.max(0, out.length - 200000)));
  const headText = new TextDecoder('latin1').decode(out.slice(0, Math.min(out.length, 200000)));
  if (!headText.includes('/Encrypt') && !tailText.includes('/Encrypt')) {
    throw new Error('加密失败：生成的文件没有加密信息，已丢弃');
  }
  return new Blob([out], { type: 'application/pdf' });
}

export async function decryptPDF(file, password) {
  await loadQpdfScript();
  const factory = window.Module;
  if (typeof factory !== 'function') throw new Error('qpdf 解密库加载失败，请重试');
  const qpdf = await factory({ wasmBinary: await loadQpdfWasmBinary() });
  const ab = await readAB(file);
  qpdf.FS.writeFile('/input.pdf', new Uint8Array(ab));
  const args = [];
  if (password) args.push('--password=' + password);
  args.push('--decrypt', '/input.pdf', '/output.pdf');
  const code = qpdf.callMain(args);
  let out = null;
  try { out = qpdf.FS.readFile('/output.pdf'); } catch { }
  if (!out || !out.length) {
    throw new Error(password ? '删除密码失败：密码不正确，或这个 PDF 已损坏' : '删除密码失败：这个 PDF 需要密码，请先填入正确密码');
  }
  return new Blob([out], { type: 'application/pdf' });
}
