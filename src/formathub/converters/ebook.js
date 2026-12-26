import { readAB, getExt } from '../utils.js';
import { CHINESE_FONT_URL, PDFJS_WORKER_URL } from '../libUrls.js';

// 中文字体缓存（与 PDF 工具箱水印用同一字体，EPUB->PDF 需要它才能写中文）
let cachedFontBytes = null;

async function loadChineseFont() {
  if (cachedFontBytes) return cachedFontBytes;
  const res = await fetch(CHINESE_FONT_URL);
  if (!res.ok) throw new Error('中文字体加载失败（' + res.status + '）');
  cachedFontBytes = await res.arrayBuffer();
  return cachedFontBytes;
}

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function escapeXml(str) { return escapeHtml(str); }

function htmlToParagraphs(html) {
  const div = document.createElement('div');
  div.innerHTML = html;
  div.querySelectorAll('script,style').forEach(el => el.remove());
  const blocks = div.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,blockquote');
  if (blocks.length) {
    return Array.from(blocks).map(el => (el.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  }
  const text = (div.textContent || '').trim();
  return text ? [text] : [];
}

async function extractEpubParagraphs(file) {
  const ab = await readAB(file);
  const zip = await JSZip.loadAsync(ab);
  const paragraphs = [];
  for (const [path, entry] of Object.entries(zip.files)) {
    if (/\.(xhtml|html|htm)$/i.test(path) && !entry.dir) {
      const html = await entry.async('text');
      paragraphs.push(...htmlToParagraphs(html));
    }
  }
  return paragraphs;
}

async function extractPdfPagesText(file) {
  const lib = window.pdfjsLib;
  if (!lib) throw new Error('PDF 解析库未加载，请重试');
  lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL; // 本地包内 worker，同源加载
  const ab = await readAB(file);
  const pdf = await lib.getDocument({ data: ab }).promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    const lines = [];
    let current = '';
    for (const item of tc.items) {
      current += item.str || '';
      if (item.hasEOL) { lines.push(current); current = ''; }
      else current += ' ';
    }
    if (current.trim()) lines.push(current);
    pages.push(lines.join('\n').replace(/[ \t]+/g, ' ').trim());
  }
  return pages.filter(Boolean);
}

function wrapText(text, font, size, maxWidth) {
  const lines = [];
  for (const raw of String(text).split('\n')) {
    const para = raw.trim();
    if (!para) continue;
    let line = '';
    for (const ch of para) {
      const test = line + ch;
      let w = 0;
      try { w = font.widthOfTextAtSize(test, size); } catch { w = test.length * size; }
      if (w > maxWidth && line) { lines.push(line); line = ch; }
      else line = test;
    }
    if (line) lines.push(line);
  }
  return lines;
}

export async function paragraphsToPdfBlob(paragraphs, title) {
  if (!window.PDFLib) throw new Error('PDF 库未加载，请重试');
  const { PDFDocument, rgb } = window.PDFLib;
  const pdfDoc = await PDFDocument.create();
  if (window.fontkit) pdfDoc.registerFontkit(window.fontkit);
  const fontBytes = await loadChineseFont();
  let font;
  try { font = await pdfDoc.embedFont(fontBytes, { subset: !!window.fontkit }); }
  catch { font = await pdfDoc.embedFont(fontBytes); }

  const pageWidth = 595.28, pageHeight = 841.89, margin = 48;
  const fontSize = 11, lineHeight = 17, maxWidth = pageWidth - margin * 2;
  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const newPage = () => { page = pdfDoc.addPage([pageWidth, pageHeight]); y = pageHeight - margin; };
  const drawLine = (line, size, dy) => {
    if (y < margin + lineHeight) newPage();
    try { page.drawText(line, { x: margin, y, size, font, color: rgb(0.1, 0.1, 0.1) }); } catch { /* skip glyphs the font cannot encode */ }
    y -= dy;
  };

  if (title) {
    for (const line of wrapText(title, font, 16, maxWidth)) drawLine(line, 16, 24);
    y -= 6;
  }
  for (const para of paragraphs) {
    const clean = String(para).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
    for (const line of wrapText(clean, font, fontSize, maxWidth)) drawLine(line, fontSize, lineHeight);
    y -= 6;
  }
  const bytes = await pdfDoc.save();
  return new Blob([bytes], { type: 'application/pdf' });
}

async function chaptersToEpubBlob(chapters, title, author = '') {
  if (typeof JSZip === 'undefined') throw new Error('ZIP 压缩库加载失败，请重试');
  const safeTitle = title || 'Converted Book';
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.folder('META-INF').file('container.xml',
    '<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
  const oebps = zip.folder('OEBPS');

  const usable = (chapters || []).filter(ch => ch.blocks && ch.blocks.length);
  if (!usable.length) throw new Error('没有提取到正文，无法转成 EPUB');

  const manifestItems = [];
  const spineItems = [];
  usable.forEach((chapter, idx) => {
    const id = 'chapter' + (idx + 1);
    const fileName = id + '.xhtml';
    const paras = chapter.blocks.map(b => b.level
      ? '<h' + Math.min(b.level + 1, 6) + '>' + escapeHtml(b.text) + '</h' + Math.min(b.level + 1, 6) + '>'
      : '<p>' + escapeHtml(b.text).replace(/\n/g, '<br/>') + '</p>').join('\n');
    const xhtml = '<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml"><head><title>' + escapeXml(safeTitle) + '</title></head><body>\n' + paras + '\n</body></html>';
    oebps.file(fileName, xhtml);
    manifestItems.push('<item id="' + id + '" href="' + fileName + '" media-type="application/xhtml+xml"/>');
    spineItems.push('<itemref idref="' + id + '"/>');
  });

  const opf = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookID" version="2.0">' +
    '<metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">' +
    '<dc:title>' + escapeXml(safeTitle) + '</dc:title>' +
    (author ? '<dc:creator>' + escapeXml(author) + '</dc:creator>' : '') +
    '<dc:language>zh</dc:language>' +
    '<dc:identifier id="BookID">urn:uuid:' + Date.now() + '</dc:identifier></metadata>' +
    '<manifest>' + manifestItems.join('') + '</manifest>' +
    '<spine>' + spineItems.join('') + '</spine></package>';
  oebps.file('content.opf', opf);

  const blob = await zip.generateAsync({ type: 'blob' });
  return new Blob([blob], { type: 'application/epub+zip' });
}

async function pdfTextToEpubBlob(pagesText, title) {
  // 每 5 页合并为一章，避免页数很多时文件碎片过多
  const chapters = [];
  for (let i = 0; i < pagesText.length; i += 5) {
    chapters.push({ blocks: pagesText.slice(i, i + 5).map(text => ({ text })) });
  }
  if (!chapters.length) throw new Error('这个 PDF 没有可提取的文字层（可能是扫描版），无法转成 EPUB');
  return chaptersToEpubBlob(chapters, title);
}

// ---------- MOBI / AZW3（KF8）真解析 ----------
// 以前这里是把文件字节里能看的 ASCII 抠出来：中文全丢、满篇标签乱码，
// 大文件还会卡死。现在用 foliate-js 的 MOBI 解析器（vendor/foliate-mobi.js，MIT）：
// PalmDOC 与 HUFF/CDIC 两种压缩都解，KF8 按骨架+片段拼回章节顺序。
function blocksFromDocument(doc) {
  if (!doc || !doc.body) return [];
  doc.querySelectorAll('script,style').forEach(el => el.remove());
  const els = Array.from(doc.body.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,blockquote,pre'));
  const blocks = [];
  for (const el of els) {
    // 父子都命中时只留子级，避免 blockquote 里的 p 重复一遍
    if (els.some(other => other !== el && other.contains(el))) continue;
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const level = /^H[1-6]$/.test(el.tagName) ? Number(el.tagName[1]) : 0;
    blocks.push({ text, level });
  }
  if (!blocks.length) {
    const text = (doc.body.textContent || '').trim();
    if (text) return text.split(/\n{2,}/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean).map(text => ({ text, level: 0 }));
  }
  return blocks;
}

// FB2 是 XML：description 里书名作者，body/section 是章节，title/p 是段落
export async function extractFb2Book(file) {
  const text = await file.text();
  const doc = new DOMParser().parseFromString(text, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('这本 FB2 解析失败，文件可能已损坏');
  const byLocal = (root, name) => Array.from(root.getElementsByTagName('*')).filter(el => el.localName === name);
  const titleInfo = byLocal(doc, 'title-info')[0];
  const title = titleInfo ? (byLocal(titleInfo, 'book-title')[0]?.textContent || '').trim() : '';
  const author = titleInfo ? byLocal(titleInfo, 'author').map(a => {
    const parts = ['first-name', 'middle-name', 'last-name'].map(n => (byLocal(a, n)[0]?.textContent || '').trim()).filter(Boolean);
    return parts.join(' ');
  }).filter(Boolean).join('、') : '';
  const chapters = [];
  for (const body of byLocal(doc, 'body')) {
    if (body.getAttribute('name') === 'notes') continue;
    const sections = Array.from(body.children).filter(el => el.localName === 'section');
    const walkSection = (section, depth) => {
      const blocks = [];
      for (const child of section.children) {
        if (child.localName === 'title') {
          const text = (child.textContent || '').replace(/\s+/g, ' ').trim();
          if (text) blocks.push({ text, level: Math.min(depth + 1, 6) });
        } else if (child.localName === 'p' || child.localName === 'subtitle' || child.localName === 'text-author') {
          const text = (child.textContent || '').replace(/\s+/g, ' ').trim();
          if (text) blocks.push({ text, level: child.localName === 'subtitle' ? Math.min(depth + 2, 6) : 0 });
        } else if (child.localName === 'epigraph' || child.localName === 'cite') {
          for (const p of byLocal(child, 'p')) {
            const text = (p.textContent || '').replace(/\s+/g, ' ').trim();
            if (text) blocks.push({ text, level: 0 });
          }
        }
      }
      if (blocks.length) chapters.push({ blocks });
      for (const child of section.children) {
        if (child.localName === 'section') walkSection(child, depth + 1);
      }
    };
    if (sections.length) sections.forEach(s => walkSection(s, 0));
    else {
      const blocks = byLocal(body, 'p').map(p => ({ text: (p.textContent || '').replace(/\s+/g, ' ').trim(), level: 0 })).filter(b => b.text);
      if (blocks.length) chapters.push({ blocks });
    }
  }
  if (!chapters.length) throw new Error('这本 FB2 没有提取到正文');
  return { title, author, chapters };
}

export async function extractMobiBook(file) {
  const { MOBI } = await import('../vendor/foliate-mobi.js');
  let book;
  try {
    book = await new MOBI({ unzlib: async a => a }).open(file);
  } catch (e) {
    throw new Error('这本 MOBI/AZW3 解析失败：' + (e?.message || e) + '。带 DRM 的 Kindle 商店书转不了，需要无 DRM 的文件。');
  }
  if (book.mobi?.headers?.palmdoc?.encryption) {
    throw new Error('这本书带 DRM 加密，没法转换。需要无 DRM 的 MOBI/AZW3 文件（自己转换或公版书那种）。');
  }
  const chapters = [];
  for (const section of book.sections || []) {
    if (!section.createDocument) continue;
    let doc;
    try { doc = await section.createDocument(); } catch { continue; }
    const blocks = blocksFromDocument(doc);
    if (blocks.length) chapters.push({ blocks });
  }
  if (!chapters.length) throw new Error('这本 MOBI/AZW3 没有提取到正文，可能是带 DRM 或文件已损坏。');
  const meta = book.metadata || {};
  return {
    title: (meta.title || '').trim(),
    author: Array.isArray(meta.author) ? meta.author.join('、') : (meta.author || ''),
    chapters,
  };
}

export async function mobiPreviewText(file, max = 500) {
  const { chapters } = await extractMobiBook(file);
  const text = chapters.flatMap(ch => ch.blocks.map(b => b.text)).join('\n\n');
  return Number.isFinite(max) ? text.slice(0, max) : text;
}

async function blocksToDocxBlob(chapters, title, author) {
  if (!window.docx) throw new Error('Word 生成库未加载，请重试');
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } = window.docx;
  const headingLevels = [null, HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6];
  const children = [];
  if (title) children.push(new Paragraph({ text: title, heading: HeadingLevel.TITLE }));
  if (author) children.push(new Paragraph({ children: [new TextRun({ text: author, italics: true })] }));
  for (const chapter of chapters) {
    for (const block of chapter.blocks) {
      if (block.level) children.push(new Paragraph({ text: block.text, heading: headingLevels[Math.min(block.level, 6)] }));
      else children.push(new Paragraph({ children: [new TextRun(block.text)], spacing: { after: 120 } }));
    }
  }
  const doc = new Document({ sections: [{ properties: {}, children }] });
  return Packer.toBlob(doc);
}

function chaptersToHtmlBlob(chapters, title, author) {
  const body = chapters.map(ch => ch.blocks.map(b => b.level
    ? '<h' + b.level + '>' + escapeHtml(b.text) + '</h' + b.level + '>'
    : '<p>' + escapeHtml(b.text) + '</p>').join('\n')).join('\n<hr>\n');
  const head = '<h1>' + escapeHtml(title) + '</h1>' + (author ? '<p><em>' + escapeHtml(author) + '</em></p>' : '');
  return new Blob(['<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + escapeHtml(title) + '</title><style>body{font-family:sans-serif;max-width:800px;margin:40px auto;line-height:1.8;color:#333}</style></head><body>' + head + body + '</body></html>'], { type: 'text/html;charset=utf-8' });
}

export async function convEbook(file, target) {
  const ext = getExt(file.name);
  const baseTitle = file.name.replace(/\.[^.]+$/, '');

  if (ext === 'epub') {
    if (typeof JSZip === 'undefined') throw new Error('ZIP 压缩库加载失败，请重试');
    const ab = await readAB(file);
    const zip = await JSZip.loadAsync(ab);
    if (target === 'txt') {
      let texts = [];
      for (const [path, entry] of Object.entries(zip.files)) {
        if (/\.(xhtml|html|htm)$/i.test(path) && !entry.dir) {
          const html = await entry.async('text');
          const div = document.createElement('div'); div.innerHTML = html;
          texts.push(div.textContent || div.innerText || '');
        }
      }
      return new Blob([texts.join('\n\n')], { type: 'text/plain;charset=utf-8' });
    }
    if (target === 'html') {
      let htmls = [];
      for (const [path, entry] of Object.entries(zip.files)) {
        if (/\.(xhtml|html|htm)$/i.test(path) && !entry.dir) htmls.push(await entry.async('text'));
      }
      const combined = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + file.name + '</title><style>body{font-family:sans-serif;max-width:800px;margin:40px auto;line-height:1.8;color:#333}</style></head><body>' + htmls.join('<hr>') + '</body></html>';
      return new Blob([combined], { type: 'text/html;charset=utf-8' });
    }
    if (target === 'pdf') {
      const paragraphs = await extractEpubParagraphs(file);
      if (!paragraphs.length) throw new Error('这本 EPUB 没有提取到正文，无法转成 PDF');
      return paragraphsToPdfBlob(paragraphs, baseTitle);
    }
    if (target === 'docx') {
      const paragraphs = await extractEpubParagraphs(file);
      if (!paragraphs.length) throw new Error('这本 EPUB 没有提取到正文，无法转成 Word');
      return blocksToDocxBlob([{ blocks: paragraphs.map(text => ({ text, level: 0 })) }], baseTitle, '');
    }
    if (target === 'epub') return file;
  }

  if (ext === 'pdf') {
    if (target === 'epub' || target === 'txt' || target === 'html' || target === 'docx') {
      const pagesText = await extractPdfPagesText(file);
      if (!pagesText.length) throw new Error('这个 PDF 没有可提取的文字层（可能是扫描版），无法转换');
      if (target === 'txt') return new Blob([pagesText.join('\n\n')], { type: 'text/plain;charset=utf-8' });
      if (target === 'html') {
        const body = pagesText.map(p => '<p>' + escapeHtml(p).replace(/\n/g, '<br/>') + '</p>').join('\n');
        return new Blob(['<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + escapeHtml(file.name) + '</title><style>body{font-family:sans-serif;max-width:800px;margin:40px auto;line-height:1.8;color:#333}</style></head><body>' + body + '</body></html>'], { type: 'text/html;charset=utf-8' });
      }
      if (target === 'docx') {
        return blocksToDocxBlob([{ blocks: pagesText.flatMap(p => p.split('\n').map(text => ({ text: text.trim(), level: 0 })).filter(b => b.text)) }], baseTitle, '');
      }
      return pdfTextToEpubBlob(pagesText, baseTitle);
    }
  }

  if (ext === 'fb2') {
    const book = await extractFb2Book(file);
    const title = book.title || baseTitle;
    if (target === 'txt') {
      const head = title + (book.author ? '\n' + book.author : '');
      const text = book.chapters.map(ch => ch.blocks.map(b => b.text).join('\n\n')).join('\n\n');
      return new Blob([head + '\n\n' + text], { type: 'text/plain;charset=utf-8' });
    }
    if (target === 'html') return chaptersToHtmlBlob(book.chapters, title, book.author);
    if (target === 'epub') return chaptersToEpubBlob(book.chapters, title, book.author);
    if (target === 'docx') return blocksToDocxBlob(book.chapters, title, book.author);
    if (target === 'pdf') return paragraphsToPdfBlob(book.chapters.flatMap(ch => ch.blocks.map(b => b.text)), title);
  }

  if (['mobi', 'azw3'].includes(ext)) {
    const book = await extractMobiBook(file);
    const title = book.title || baseTitle;
    if (target === 'txt') {
      const head = title + (book.author ? '\n' + book.author : '');
      const text = book.chapters.map(ch => ch.blocks.map(b => b.text).join('\n\n')).join('\n\n');
      return new Blob([head + '\n\n' + text], { type: 'text/plain;charset=utf-8' });
    }
    if (target === 'html') return chaptersToHtmlBlob(book.chapters, title, book.author);
    if (target === 'epub') return chaptersToEpubBlob(book.chapters, title, book.author);
    if (target === 'docx') return blocksToDocxBlob(book.chapters, title, book.author);
    if (target === 'pdf') {
      const paragraphs = book.chapters.flatMap(ch => ch.blocks.map(b => b.text));
      return paragraphsToPdfBlob(paragraphs, title);
    }
  }
  throw new Error('电子书该转换组合暂不支持');
}
