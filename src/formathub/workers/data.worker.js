// data.worker.js - 数据格式转换 Worker
// 库已打包进产物（?url），在 Worker 内同步加载本地文件，不影响主线程 UI
import papaparseUrl from '../../../node_modules/papaparse/papaparse.min.js?url';
import jsyamlUrl from '../../../node_modules/js-yaml/dist/js-yaml.min.js?url';
import xlsxUrl from '../../../node_modules/xlsx/dist/xlsx.full.min.js?url';
importScripts(papaparseUrl, jsyamlUrl, xlsxUrl);

// ===== 轻量 TOML 解析/序列化（Worker 内联，避免额外 CDN 依赖） =====
// 覆盖常用子集：表/数组表、点分键、内联表、数组（可跨行）、
// 基本/字面字符串、整数/浮点/布尔、行尾注释。日期时间按字符串保留。
const TOML = {
  parse(str) {
    const obj = {};
    let current = obj;
    const stripComment = line => {
      let quote = null;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (quote) { if (ch === quote && line[i - 1] !== '\\') quote = null; }
        else if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '#') return line.slice(0, i);
      }
      return line;
    };
    const splitTop = s => {
      const parts = [];
      let depth = 0, quote = null, start = 0;
      for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (quote) { if (ch === quote && s[i - 1] !== '\\') quote = null; }
        else if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '[' || ch === '{') depth++;
        else if (ch === ']' || ch === '}') depth--;
        else if (ch === ',' && depth === 0) { parts.push(s.slice(start, i)); start = i + 1; }
      }
      parts.push(s.slice(start));
      return parts.map(p => p.trim()).filter(Boolean);
    };
    const parseValue = raw => {
      const val = raw.trim();
      if (val.startsWith('"""') && val.endsWith('"""')) return val.slice(3, -3);
      if (val.startsWith("'''") && val.endsWith("'''")) return val.slice(3, -3);
      if (val.startsWith('"') && val.endsWith('"')) {
        try { return JSON.parse(val); } catch { return val.slice(1, -1); }
      }
      if (val.startsWith("'") && val.endsWith("'")) return val.slice(1, -1);
      if (val === 'true') return true;
      if (val === 'false') return false;
      if (val === 'inf' || val === '+inf') return Infinity;
      if (val === '-inf') return -Infinity;
      if (val === 'nan') return NaN;
      if (val.startsWith('[') && val.endsWith(']')) {
        return splitTop(val.slice(1, -1)).map(parseValue);
      }
      if (val.startsWith('{') && val.endsWith('}')) {
        const o = {};
        for (const part of splitTop(val.slice(1, -1))) {
          const eq = part.indexOf('=');
          if (eq > 0) setPath(o, part.slice(0, eq).trim(), parseValue(part.slice(eq + 1)));
        }
        return o;
      }
      const num = Number(val.replace(/_/g, ''));
      if (val !== '' && !Number.isNaN(num)) return num;
      return val; // 日期时间等按字符串保留
    };
    const parseKey = k => k.split('.').map(s => {
      s = s.trim();
      if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) return s.slice(1, -1);
      return s;
    });
    function setPath(target, key, value) {
      const keys = parseKey(key);
      let node = target;
      for (let i = 0; i < keys.length - 1; i++) {
        if (!node[keys[i]] || typeof node[keys[i]] !== 'object') node[keys[i]] = {};
        node = node[keys[i]];
      }
      node[keys[keys.length - 1]] = value;
    }
    const rawLines = String(str).split('\n');
    for (let li = 0; li < rawLines.length; li++) {
      let line = stripComment(rawLines[li]).trim();
      if (!line) continue;
      // 数组/内联表跨行：括号没闭合就接着拼下一行
      while ((line.match(/\[/g) || []).length > (line.match(/\]/g) || []).length && li + 1 < rawLines.length && line.includes('=')) {
        li++;
        line += ' ' + stripComment(rawLines[li]).trim();
      }
      if (line.startsWith('[[') && line.endsWith(']]')) {
        const keys = parseKey(line.slice(2, -2));
        current = obj;
        for (let i = 0; i < keys.length - 1; i++) {
          if (!current[keys[i]]) current[keys[i]] = {};
          current = current[keys[i]];
        }
        const lastKey = keys[keys.length - 1];
        if (!Array.isArray(current[lastKey])) current[lastKey] = [];
        current[lastKey].push({});
        current = current[lastKey][current[lastKey].length - 1];
        continue;
      }
      if (line.startsWith('[') && line.endsWith(']')) {
        const keys = parseKey(line.slice(1, -1));
        current = obj;
        for (const k of keys) {
          if (!current[k] || typeof current[k] !== 'object') current[k] = {};
          current = current[k];
        }
        continue;
      }
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      setPath(current, line.slice(0, eq).trim(), parseValue(line.slice(eq + 1)));
    }
    return obj;
  },
  stringify(obj) {
    const lines = [];
    const keyName = k => /^[A-Za-z0-9_-]+$/.test(k) ? k : JSON.stringify(k);
    const scalar = v => {
      if (typeof v === 'string') return JSON.stringify(v);
      if (typeof v === 'number') {
        if (v === Infinity) return 'inf';
        if (v === -Infinity) return '-inf';
        if (Number.isNaN(v)) return 'nan';
        return String(v);
      }
      return String(v);
    };
    const isTable = v => v && typeof v === 'object' && !Array.isArray(v);
    const isTableArray = v => Array.isArray(v) && v.length && v.every(isTable);
    function writeTable(table, prefix) {
      // 先写标量/普通数组，再写子表：顺序反了标量会落进子表里
      for (const [k, v] of Object.entries(table)) {
        if (v == null || isTable(v) || isTableArray(v)) continue;
        if (Array.isArray(v)) {
          lines.push(keyName(k) + ' = [' + v.map(x => isTable(x) ? inlineTable(x) : scalar(x)).join(', ') + ']');
        } else {
          lines.push(keyName(k) + ' = ' + scalar(v));
        }
      }
      for (const [k, v] of Object.entries(table)) {
        const path = prefix ? prefix + '.' + keyName(k) : keyName(k);
        if (isTable(v)) {
          lines.push('');
          lines.push('[' + path + ']');
          writeTable(v, path);
        } else if (isTableArray(v)) {
          for (const item of v) {
            lines.push('');
            lines.push('[[' + path + ']]');
            writeTable(item, path);
          }
        }
      }
    }
    function inlineTable(table) {
      return '{ ' + Object.entries(table).filter(([, v]) => v != null)
        .map(([k, v]) => keyName(k) + ' = ' + (isTable(v) ? inlineTable(v)
          : Array.isArray(v) ? '[' + v.map(x => isTable(x) ? inlineTable(x) : scalar(x)).join(', ') + ']'
          : scalar(v))).join(', ') + ' }';
    }
    if (Array.isArray(obj)) {
      // TOML 根必须是表：数组包一层 items
      writeTable({ items: obj }, '');
    } else if (isTable(obj)) {
      writeTable(obj, '');
    } else {
      lines.push('value = ' + scalar(obj));
    }
    return lines.join('\n').replace(/^\n+/, '');
  }
};

// ===== XML 工具 =====
function toXML(obj, root) {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  // JSON 的键不一定是合法 XML 标签名（空格、数字开头等），清洗后再用，
  // 不然生成的是打不开的假 XML
  const tagName = k => {
    let name = String(k).replace(/[^A-Za-z0-9_\-一-鿿]/g, '_');
    if (!/^[A-Za-z_一-鿿]/.test(name)) name = '_' + name;
    return name || '_';
  };
  const build = (v, tag) => {
    const name = tagName(tag);
    if (v == null) return '<' + name + '/>';
    if (typeof v !== 'object') return '<' + name + '>' + esc(v) + '</' + name + '>';
    if (Array.isArray(v)) return v.map(x => build(x, tag)).join('');
    let attrs = '';
    let inner = '';
    for (const [k, x] of Object.entries(v)) {
      if (k.startsWith('@_')) attrs += ' ' + tagName(k.slice(2)) + '="' + esc(x) + '"';
      else if (k === '#text') inner += esc(x);
      else inner += build(x, k);
    }
    return inner ? '<' + name + attrs + '>' + inner + '</' + name + '>' : '<' + name + attrs + '/>';
  };
  const rootName = tagName(root);
  const body = (obj && typeof obj === 'object' && !Array.isArray(obj))
    ? Object.entries(obj).filter(([k]) => !k.startsWith('@_') && k !== '#text').map(([k, x]) => build(x, k)).join('')
    : build(obj, 'item');
  const rootAttrs = (obj && typeof obj === 'object' && !Array.isArray(obj))
    ? Object.entries(obj).filter(([k]) => k.startsWith('@_')).map(([k, x]) => ' ' + tagName(k.slice(2)) + '="' + esc(x) + '"').join('')
    : '';
  return '<?xml version="1.0" encoding="UTF-8"?>\n<' + rootName + rootAttrs + '>\n' + body + '\n</' + rootName + '>';
}

// Worker 内没有 DOM，不能用 DOMParser：用一个小型 XML 解析器，
// 语义与主线程 DOMParser 版 xmlToObj 保持一致：属性以 @_名字 保留，
// 混合文本放 #text；无子元素无属性的取其文本（含 CDATA）；重复的
// 同名子元素折成数组。格式错误的 XML 会抛错。
function xmlToObj(xml) {
  let i = 0;
  const len = xml.length;
  if (xml.charCodeAt(0) === 0xFEFF) i = 1; // BOM
  const fail = msg => { throw new Error('XML 解析失败：' + msg); };
  const isWs = ch => ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r';

  const decodeEntities = s => s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (m, body) => {
    if (body === 'amp') return '&';
    if (body === 'lt') return '<';
    if (body === 'gt') return '>';
    if (body === 'quot') return '"';
    if (body === 'apos') return "'";
    const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
    if (Number.isNaN(code) || code < 0 || code > 0x10FFFF) fail('无效的字符引用：' + m);
    return String.fromCodePoint(code);
  });

  function skipMisc() {
    for (;;) {
      while (i < len && isWs(xml[i])) i++;
      if (xml.startsWith('<!--', i)) {
        const end = xml.indexOf('-->', i + 4);
        if (end === -1) fail('注释未闭合');
        i = end + 3;
      } else if (xml.startsWith('<?', i)) {
        const end = xml.indexOf('?>', i + 2);
        if (end === -1) fail('处理指令未闭合');
        i = end + 2;
      } else if (/^<!doctype/i.test(xml.slice(i, i + 9))) {
        // DOCTYPE：跳到 '>'，内部子集 [...] 里的 '>' 不算结束
        let depth = 0, quote = null, j = i;
        for (; j < len; j++) {
          const ch = xml[j];
          if (quote) { if (ch === quote) quote = null; }
          else if (ch === '"' || ch === "'") quote = ch;
          else if (ch === '[') depth++;
          else if (ch === ']') depth--;
          else if (ch === '>' && depth <= 0) break;
        }
        if (j >= len) fail('DOCTYPE 未闭合');
        i = j + 1;
      } else break;
    }
  }

  function readName() {
    const start = i;
    while (i < len && !isWs(xml[i]) && xml[i] !== '/' && xml[i] !== '>' && xml[i] !== '=') i++;
    return xml.slice(start, i);
  }

  function parseElement() {
    // 调用时 xml[i] === '<' 且不是 '</'、'<!'、'<?'
    i++; // '<'
    const name = readName();
    if (!name) fail('缺少元素名');
    // 读属性（属性值里的 '>' 不算标签结束），属性以 @_名字 保留，不再悄悄丢掉
    const attrs = {};
    let selfClosing = false;
    for (;;) {
      while (i < len && isWs(xml[i])) i++;
      if (i >= len) fail('元素 <' + name + '> 未闭合');
      if (xml[i] === '/' && xml[i + 1] === '>') { selfClosing = true; i += 2; break; }
      if (xml[i] === '>') { i++; break; }
      const attrName = readName();
      if (!attrName) fail('元素 <' + name + '> 属性格式错误');
      while (i < len && isWs(xml[i])) i++;
      let attrValue = '';
      if (xml[i] === '=') {
        i++;
        while (i < len && isWs(xml[i])) i++;
        const q = xml[i];
        if (q !== '"' && q !== "'") fail('属性 ' + attrName + ' 的值缺少引号');
        i++;
        const end = xml.indexOf(q, i);
        if (end === -1) fail('属性 ' + attrName + ' 未闭合');
        attrValue = decodeEntities(xml.slice(i, end));
        i = end + 1;
      }
      attrs['@_' + attrName] = attrValue;
    }
    if (selfClosing) return { name, children: [], text: '', attrs };
    let text = '';
    const children = [];
    for (;;) {
      if (i >= len) fail('元素 <' + name + '> 未闭合');
      if (xml.startsWith('</', i)) {
        i += 2;
        while (i < len && isWs(xml[i])) i++;
        const closeName = readName();
        while (i < len && isWs(xml[i])) i++;
        if (xml[i] !== '>') fail('结束标签格式错误');
        i++;
        if (closeName !== name) fail('标签不匹配：<' + name + '> 与 </' + closeName + '>');
        return { name, children, text, attrs };
      }
      if (xml.startsWith('<!--', i)) {
        const end = xml.indexOf('-->', i + 4);
        if (end === -1) fail('注释未闭合');
        i = end + 3;
        continue;
      }
      if (xml.startsWith('<![CDATA[', i)) {
        const end = xml.indexOf(']]>', i + 9);
        if (end === -1) fail('CDATA 未闭合');
        text += xml.slice(i + 9, end);
        i = end + 3;
        continue;
      }
      if (xml.startsWith('<?', i)) {
        const end = xml.indexOf('?>', i + 2);
        if (end === -1) fail('处理指令未闭合');
        i = end + 2;
        continue;
      }
      if (xml[i] === '<') { children.push(parseElement()); continue; }
      const next = xml.indexOf('<', i);
      const raw = next === -1 ? xml.slice(i) : xml.slice(i, next);
      text += decodeEntities(raw);
      i = next === -1 ? len : next;
    }
  }

  const toValue = node => {
    const attrs = node.attrs || {};
    if (!node.children.length && !Object.keys(attrs).length) return node.text;
    const o = { ...attrs };
    for (const ch of node.children) {
      const v = toValue(ch);
      if (o[ch.name] === undefined) o[ch.name] = v;
      else if (Array.isArray(o[ch.name])) o[ch.name].push(v);
      else o[ch.name] = [o[ch.name], v];
    }
    const text = node.text.trim();
    if (text) o['#text'] = text;
    return o;
  };

  skipMisc();
  if (i >= len) fail('文档为空');
  if (xml[i] !== '<' || xml.startsWith('</', i) || xml.startsWith('<!', i) || xml.startsWith('<?', i)) fail('文档开头不是元素');
  const root = parseElement();
  skipMisc();
  if (i < len) fail('根元素后有多余内容');
  return toValue(root);
}

// ===== 主消息处理 =====
self.onmessage = function(e) {
  const { id, type, payload } = e.data;

  try {
    if (type === 'convert') {
      const { text, ext, target } = payload;
      let data;

      self.postMessage({ id, type: 'progress', value: 20 });

      if (ext === 'json') data = JSON.parse(text);
      else if (ext === 'csv') data = Papa.parse(text, { header: true }).data;
      else if (ext === 'xml') data = xmlToObj(text);
      else if (ext === 'yaml' || ext === 'yml') data = jsyaml.load(text);
      else if (ext === 'toml') data = TOML.parse(text);

      self.postMessage({ id, type: 'progress', value: 60 });

      let out, mime, outExt = target;
      if (target === 'json') { out = JSON.stringify(data, null, 2); mime = 'application/json'; }
      else if (target === 'csv') { out = Papa.unparse(Array.isArray(data) ? data : [data]); mime = 'text/csv'; }
      else if (target === 'xml') { out = toXML(data, 'data'); mime = 'application/xml'; }
      else if (target === 'yaml') { out = jsyaml.dump(data); mime = 'text/yaml'; outExt = 'yaml'; }
      else if (target === 'toml') { out = TOML.stringify(data); mime = 'text/toml'; }

      self.postMessage({ id, type: 'progress', value: 90 });
      self.postMessage({ id, type: 'complete', result: { mode: 'text', text: out, mime, ext: outExt } });
    }
    else if (type === 'convertXLSX') {
      const { arrayBuffer, target } = payload;
      const wb = XLSX.read(arrayBuffer, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const escHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

      self.postMessage({ id, type: 'progress', value: 40 });

      let out, mime;
      if (target === 'csv') {
        out = XLSX.utils.sheet_to_csv(ws);
        mime = 'text/csv';
      } else if (target === 'txt') {
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
        out = rows.map(r => r.map(c => c ?? '').join('\t')).join('\n');
        mime = 'text/plain';
      } else if (target === 'md') {
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
        if (!rows.length) { out = ''; }
        else {
          const cell = c => String(c ?? '').replace(/\|/g, '\\|').replace(/\n/g, '<br>');
          const head = rows[0].map(cell);
          const lines = ['| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |'];
          for (const row of rows.slice(1)) lines.push('| ' + head.map((_, i) => cell(row[i])).join(' | ') + ' |');
          out = lines.join('\n');
        }
        mime = 'text/markdown';
      } else if (target === 'json') {
        // 多个工作表时按表名分开，不再只留第一张表
        const data = wb.SheetNames.length === 1
          ? XLSX.utils.sheet_to_json(ws)
          : Object.fromEntries(wb.SheetNames.map(name => [name, XLSX.utils.sheet_to_json(wb.Sheets[name])]));
        out = JSON.stringify(data, null, 2);
        mime = 'application/json';
      } else if (target === 'xlsx' || target === 'ods') {
        out = XLSX.write(wb, { bookType: target, type: 'array' });
        mime = target === 'xlsx'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : 'application/vnd.oasis.opendocument.spreadsheet';
      } else if (target === 'html') {
        const sections = wb.SheetNames.map(name =>
          (wb.SheetNames.length > 1 ? '<h2>' + escHtml(name) + '</h2>' : '') + XLSX.utils.sheet_to_html(wb.Sheets[name])).join('\n');
        out = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>table{border-collapse:collapse;font-size:13px}td,th{border:1px solid #ccc;padding:6px 10px}</style></head><body>' + sections + '</body></html>';
        mime = 'text/html';
      }

      self.postMessage({ id, type: 'progress', value: 90 });

      if (target === 'xlsx' || target === 'ods') {
        self.postMessage({ id, type: 'complete', result: { mode: 'arraybuffer', data: out, mime } });
      } else {
        self.postMessage({ id, type: 'complete', result: { mode: 'text', text: out, mime } });
      }
    }
  } catch (err) {
    self.postMessage({ id, type: 'error', message: err.message });
  }
};
