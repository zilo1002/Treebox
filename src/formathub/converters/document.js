import { readAB, readText, getExt } from '../utils.js';
import { paragraphsToPdfBlob } from './ebook.js';

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// 轻量 Markdown -> HTML：标题/段落/粗斜体/行内代码/链接/图片/列表/引用/分隔线/代码块
function mdInline(s) {
  return escapeHtml(s)
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img alt="$1" src="$2">')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
}
export function mdToHtml(md) {
  const out = [];
  let inCode = false, listType = null;
  const closeList = () => { if (listType) { out.push('</' + listType + '>'); listType = null; } };
  for (const rawLine of String(md).split('\n')) {
    const line = rawLine.replace(/\r$/, '');
    if (/^```/.test(line.trim())) {
      if (inCode) { out.push('</code></pre>'); inCode = false; }
      else { closeList(); out.push('<pre><code>'); inCode = true; }
      continue;
    }
    if (inCode) { out.push(escapeHtml(line)); continue; }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    const ul = line.match(/^\s*[-*+]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (heading) { closeList(); out.push('<h' + heading[1].length + '>' + mdInline(heading[2].trim()) + '</h' + heading[1].length + '>'); }
    else if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { closeList(); out.push('<hr>'); }
    else if (/^>\s?/.test(line)) { closeList(); out.push('<blockquote>' + mdInline(line.replace(/^>\s?/, '')) + '</blockquote>'); }
    else if (ul || ol) {
      const type = ul ? 'ul' : 'ol';
      if (listType !== type) { closeList(); out.push('<' + type + '>'); listType = type; }
      out.push('<li>' + mdInline((ul || ol)[1]) + '</li>');
    } else if (!line.trim()) closeList();
    else { closeList(); out.push('<p>' + mdInline(line.trim()) + '</p>'); }
  }
  if (inCode) out.push('</code></pre>');
  closeList();
  return out.join('\n');
}

function htmlDoc(html) {
  const div = document.createElement('div');
  div.innerHTML = html;
  div.querySelectorAll('script,style').forEach(el => el.remove());
  return div;
}
export function htmlToText(html) {
  const div = htmlDoc(html);
  const blocks = div.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,tr');
  if (blocks.length) {
    return Array.from(blocks)
      .filter(el => !Array.from(blocks).some(o => o !== el && o.contains(el)))
      .map(el => (el.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n\n');
  }
  return (div.textContent || '').trim();
}
export function htmlToMd(html) {
  const div = htmlDoc(html);
  const inline = node => {
    let s = '';
    for (const child of node.childNodes) {
      if (child.nodeType === 3) s += child.textContent;
      else if (child.nodeType === 1) {
        const tag = child.tagName.toLowerCase();
        if (tag === 'br') s += '\n';
        else if (tag === 'strong' || tag === 'b') s += '**' + inline(child) + '**';
        else if (tag === 'em' || tag === 'i') s += '*' + inline(child) + '*';
        else if (tag === 'code') s += '`' + child.textContent + '`';
        else if (tag === 'a') s += '[' + inline(child) + '](' + (child.getAttribute('href') || '') + ')';
        else if (tag === 'img') s += '![' + (child.getAttribute('alt') || '') + '](' + (child.getAttribute('src') || '') + ')';
        else s += inline(child);
      }
    }
    return s;
  };
  const out = [];
  const walk = node => {
    for (const child of node.children) {
      const tag = child.tagName.toLowerCase();
      if (/^h[1-6]$/.test(tag)) out.push('#'.repeat(Number(tag[1])) + ' ' + inline(child).trim());
      else if (tag === 'p' || tag === 'div') { const s = inline(child).trim(); if (s) out.push(s); }
      else if (tag === 'li') out.push('- ' + inline(child).trim());
      else if (tag === 'blockquote') out.push('> ' + inline(child).trim());
      else if (tag === 'pre') out.push('```\n' + child.textContent.trim() + '\n```');
      else if (tag === 'hr') out.push('---');
      else walk(child);
    }
  };
  walk(div);
  return out.filter(Boolean).join('\n\n');
}
function mdToText(md) {
  return String(md)
    .replace(/```[\s\S]*?```/g, m => m.replace(/^```.*$/gm, ''))
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^>\s?/gm, '');
}

// 只有生成 PDF 的分支才需要 jsPDF：按需取用，库未加载时报明错，
// 纯文本互转（txt/md/html/docx）不再因为 window.jspdf 未就绪而崩掉。
function getJsPDF() {
  const jsPDF = window.jspdf && window.jspdf.jsPDF;
  if (typeof jsPDF !== 'function') throw new Error('PDF 生成库未加载成功，请检查网络后重试 / PDF library failed to load, please check your connection and retry');
  return jsPDF;
}

export async function convDoc(file, target) {
  const ext = getExt(file.name);

  if (ext === 'docx') {
    const ab = await readAB(file);
    if (target === 'txt') {
      const r = await mammoth.extractRawText({ arrayBuffer: ab });
      return new Blob([r.value], { type: 'text/plain;charset=utf-8' });
    }
    if (target === 'md') {
      const r = await mammoth.convertToMarkdown({ arrayBuffer: ab });
      return new Blob([r.value], { type: 'text/plain;charset=utf-8' });
    }
    if (target === 'html') {
      const r = await mammoth.convertToHtml({ arrayBuffer: ab });
      const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + file.name + '</title></head><body>' + r.value + '</body></html>';
      return new Blob([html], { type: 'text/html;charset=utf-8' });
    }
    if (target === 'pdf') {
      // 以前是整页截图塞进一页 PDF：长文档直接被裁掉，文字也选不中。
      // 现在抽正文段落用中文字体排版分页（图片/表格样式不带）。
      const r = await mammoth.extractRawText({ arrayBuffer: ab });
      const paragraphs = r.value.split('\n').map(s => s.trim()).filter(Boolean);
      if (!paragraphs.length) throw new Error('这个 Word 文档没有提取到正文，无法转成 PDF');
      return paragraphsToPdfBlob(paragraphs, file.name.replace(/\.[^.]+$/, ''));
    }
    if (target === 'docx') return file;
  }

  if (['xlsx', 'xls', 'csv', 'ods'].includes(ext)) {
    const ab = await readAB(file);
    const wb = XLSX.read(ab, { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    if (target === 'csv') {
      return new Blob([XLSX.utils.sheet_to_csv(ws)], { type: 'text/csv;charset=utf-8' });
    }
    if (target === 'txt') {
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
      return new Blob([rows.map(r => r.map(c => c ?? '').join('\t')).join('\n')], { type: 'text/plain;charset=utf-8' });
    }
    if (target === 'md') {
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
      if (!rows.length) return new Blob([''], { type: 'text/markdown;charset=utf-8' });
      const cell = c => String(c ?? '').replace(/\|/g, '\\|').replace(/\n/g, '<br>');
      const head = rows[0].map(cell);
      const lines = ['| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |'];
      for (const row of rows.slice(1)) lines.push('| ' + head.map((_, i) => cell(row[i])).join(' | ') + ' |');
      return new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    }
    if (target === 'json') {
      // 多个工作表时按表名分开，不再只留第一张表悄悄丢掉其余
      const data = wb.SheetNames.length === 1
        ? XLSX.utils.sheet_to_json(ws)
        : Object.fromEntries(wb.SheetNames.map(name => [name, XLSX.utils.sheet_to_json(wb.Sheets[name])]));
      return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    }
    if (target === 'xlsx' || target === 'ods') {
      const out = XLSX.write(wb, { bookType: target, type: 'array' });
      const mime = target === 'xlsx'
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'application/vnd.oasis.opendocument.spreadsheet';
      return new Blob([out], { type: mime });
    }
    if (target === 'html') {
      const sections = wb.SheetNames.map(name =>
        (wb.SheetNames.length > 1 ? '<h2>' + escapeHtml(name) + '</h2>' : '') + XLSX.utils.sheet_to_html(wb.Sheets[name])).join('\n');
      const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>table{border-collapse:collapse;font-size:13px}td,th{border:1px solid #ccc;padding:6px 10px}</style></head><body>' + sections + '</body></html>';
      return new Blob([html], { type: 'text/html;charset=utf-8' });
    }
  }

  if (['txt', 'md', 'html', 'htm'].includes(ext) && target === 'pdf') {
    // jsPDF 默认字体写不了中文（出来是乱码），改用 PDFLib+中文字体排版
    const raw = await readText(file);
    const text = ext === 'md' ? mdToText(raw) : (ext === 'txt' ? raw : htmlToText(raw));
    const paragraphs = text.split('\n').map(s => s.trim()).filter(Boolean);
    if (!paragraphs.length) throw new Error('文件里没有可转换的文字');
    return paragraphsToPdfBlob(paragraphs, file.name.replace(/\.[^.]+$/, ''));
  }

    if (['txt', 'md', 'html', 'htm'].includes(ext) && ['txt', 'md', 'html'].includes(target)) {
    const raw = await readText(file);
    const isHtml = ext === 'html' || ext === 'htm';
    let out;
    if (target === 'html') {
      const body = ext === 'md' ? mdToHtml(raw)
        : isHtml ? htmlDoc(raw).innerHTML
        : raw.split(/\n{2,}/).map(p => '<p>' + escapeHtml(p.trim()).replace(/\n/g, '<br>') + '</p>').join('\n');
      out = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + escapeHtml(file.name) + '</title><style>body{font-family:sans-serif;max-width:800px;margin:40px auto;line-height:1.8;color:#333}</style></head><body>' + body + '</body></html>';
    } else if (target === 'md') {
      out = isHtml ? htmlToMd(raw) : raw;
    } else {
      out = isHtml ? htmlToText(raw) : (ext === 'md' ? mdToText(raw) : raw);
    }
    const mime = target === 'html' ? 'text/html' : (target === 'md' ? 'text/markdown' : 'text/plain');
    return new Blob([out], { type: mime + ';charset=utf-8' });
  }

    if (['txt', 'md', 'html', 'htm'].includes(ext) && target === 'docx') {
    const text = await readText(file);
    const { Document, Packer, Paragraph, TextRun } = window.docx;
    let paragraphs = [];
    if (ext === 'html' || ext === 'htm') {
      // 简单 HTML 解析：把 <p>、<br>、<h1>-<h6> 转为段落
      const div = document.createElement('div');
      div.innerHTML = text;
      const walk = (node) => {
        if (node.nodeType === 3 && node.textContent.trim()) {
          return [new TextRun(node.textContent)];
        }
        if (node.nodeType !== 1) return [];
        const tag = node.tagName.toLowerCase();
        if (tag === 'br') return [new TextRun({ text: '', break: 1 })];
        const runs = [];
        for (const child of node.childNodes) {
          runs.push(...walk(child));
        }
        if (tag === 'p' || tag === 'div' || tag === 'li') {
          if (runs.length) paragraphs.push(new Paragraph({ children: runs }));
          else paragraphs.push(new Paragraph(''));
        } else if (/^h[1-6]$/.test(tag)) {
          const level = parseInt(tag[1]);
          paragraphs.push(new Paragraph({
            children: runs,
            heading: level <= 3 ? 'Heading' + level : undefined
          }));
        } else if (runs.length) {
          return runs;
        }
        return [];
      };
      for (const child of div.childNodes) walk(child);
    } else {
      // txt / md：按行分割
      const lines = text.split('\n');
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) {
          paragraphs.push(new Paragraph(''));
          continue;
        }
        // Markdown 简单处理：# 标题、**粗体**、*斜体*
        if (ext === 'md') {
          let runs = [];
          let remaining = trimmed;
          // 标题
          const headingMatch = remaining.match(/^(#{1,6})\s+(.*)$/);
          if (headingMatch) {
            const level = Math.min(headingMatch[1].length, 3);
            paragraphs.push(new Paragraph({
              children: [new TextRun({ text: headingMatch[2], bold: true, size: 28 - level * 2 })],
              heading: 'Heading' + level
            }));
            continue;
          }
          // 粗体/斜体/普通文本
          const parts = remaining.split(/(\*\*.*?\*\*|\*.*?\*)/g);
          for (const part of parts) {
            if (part.startsWith('**') && part.endsWith('**')) {
              runs.push(new TextRun({ text: part.slice(2, -2), bold: true }));
            } else if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
              runs.push(new TextRun({ text: part.slice(1, -1), italics: true }));
            } else {
              runs.push(new TextRun(part));
            }
          }
          paragraphs.push(new Paragraph({ children: runs }));
        } else {
          paragraphs.push(new Paragraph(trimmed));
        }
      }
    }
    if (!paragraphs.length) paragraphs.push(new Paragraph(''));
    const doc = new Document({ sections: [{ properties: {}, children: paragraphs }] });
    const blob = await Packer.toBlob(doc);
    return blob;
  }

  throw new Error('该转换组合暂不支持');
}

export async function mergeDocs(files, target, customName) {
  let contents = [];
  for (const f of files) {
    const ext = getExt(f.name);
    if (ext === 'docx') {
      const ab = await f.arrayBuffer();
      const r = await mammoth.extractRawText({ arrayBuffer: ab });
      contents.push(r.value);
    } else if (['txt', 'md', 'html'].includes(ext)) {
      const text = await f.text();
      contents.push(text);
    } else {
      throw new Error('仅支持 TXT/MD/HTML/DOCX 文件合并');
    }
  }
  const joined = contents.join('\n\n---\n\n');
  const mime = target === 'html' ? 'text/html' : (target === 'md' ? 'text/markdown' : 'text/plain');
  const ext = target === 'html' ? 'html' : (target === 'md' ? 'md' : 'txt');
  const name = customName || ('merged.' + ext);
  return { blob: new Blob([joined], { type: mime + ';charset=utf-8' }), name };
}
