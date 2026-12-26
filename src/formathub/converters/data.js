import { readText, getExt } from '../utils.js';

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

function xmlToObj(xml) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('XML 解析失败：文件格式不正确');
  const parse = n => {
    const attrs = {};
    for (const attr of n.attributes || []) attrs['@_' + attr.name] = attr.value;
    if (!n.children.length && !Object.keys(attrs).length) return n.textContent;
    const o = { ...attrs };
    for (const ch of n.children) {
      const k = ch.nodeName;
      if (o[k] === undefined) o[k] = parse(ch);
      else if (Array.isArray(o[k])) o[k].push(parse(ch));
      else o[k] = [o[k], parse(ch)];
    }
    const text = Array.from(n.childNodes).filter(c => c.nodeType === 3).map(c => c.textContent).join('').trim();
    if (text) o['#text'] = text;
    return o;
  };
  return parse(doc.documentElement);
}

export async function convData(file, target) {
  const ext = getExt(file.name);
  const text = await readText(file);
  let data;
  if (ext === 'json') data = JSON.parse(text);
  else if (ext === 'csv') data = Papa.parse(text, { header: true }).data;
  else if (ext === 'xml') data = xmlToObj(text);
  else if (ext === 'yaml' || ext === 'yml') data = jsyaml.load(text);
  else if (ext === 'toml') data = TOML.parse(text);
  else throw new Error('不支持的数据格式');

  let out, mime, outExt = target;
  if (target === 'json') { out = JSON.stringify(data, null, 2); mime = 'application/json'; }
  else if (target === 'csv') { out = Papa.unparse(Array.isArray(data) ? data : [data]); mime = 'text/csv'; }
  else if (target === 'xml') { out = toXML(data, 'data'); mime = 'application/xml'; }
  else if (target === 'yaml') { out = jsyaml.dump(data); mime = 'text/yaml'; outExt = 'yaml'; }
  else if (target === 'toml') { out = TOML.stringify(data); mime = 'text/toml'; }
  else throw new Error('不支持的目标格式');

  return new Blob([out], { type: mime + ';charset=utf-8' });
}