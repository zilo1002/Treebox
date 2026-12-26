import { readAB, getExt } from '../utils.js';
import { ZIPJS_URL } from '../libUrls.js';

/**
 * ZIP 解压（含带密码的 ZIP）
 * 普通 ZIP 以前用 JSZip 就能解，但 JSZip 不支持加密 ZIP。
 * 这里改用 zip.js（no-worker 版，约 90KB，已打包进产物，只在解压时按需加载本地文件），
 * 它支持传统 ZipCrypto 和 AES 加密：必须填入正确密码，
 * 没填会报 __ZIP_NEEDS_PASSWORD__，填错会报 __ZIP_WRONG_PASSWORD__，
 * 都不会生成假的解压结果。
 */
let zipJsPromise = null;

function loadZipJs() {
  if (typeof window !== 'undefined' && window.zip && window.zip.ZipReader) return Promise.resolve(window.zip);
  if (zipJsPromise) return zipJsPromise;
  zipJsPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = ZIPJS_URL;
    script.onload = () => {
      if (window.zip && window.zip.ZipReader) {
        try { window.zip.configure({ useWebWorkers: false }); } catch { }
        resolve(window.zip);
      } else {
        zipJsPromise = null;
        reject(new Error('ZIP 解压库加载失败，请重试'));
      }
    };
    script.onerror = () => { zipJsPromise = null; reject(new Error('ZIP 解压库加载失败，请重试')); };
    document.head.appendChild(script);
  });
  return zipJsPromise;
}

// TAR 解析（ustar/pax/gnu 长名）：512 字节头 + 数据块
function parseTar(buffer) {
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('utf-8');
  const readStr = (off, len) => decoder.decode(bytes.subarray(off, off + len)).split('\0')[0];
  const readOctal = (off, len) => {
    const s = readStr(off, len).trim();
    return s ? parseInt(s, 8) || 0 : 0;
  };
  const entries = [];
  let offset = 0;
  let longName = '';
  let paxPath = '';
  while (offset + 512 <= bytes.length) {
    const header = bytes.subarray(offset, offset + 512);
    if (header.every(b => b === 0)) break;
    let name = readStr(offset, 100);
    const prefix = readStr(offset + 345, 155);
    if (prefix) name = prefix + '/' + name;
    const size = readOctal(offset + 124, 12);
    const type = String.fromCharCode(bytes[offset + 156] || 48);
    const dataStart = offset + 512;
    const data = bytes.subarray(dataStart, dataStart + size);
    if (type === 'L') {
      longName = decoder.decode(data).split('\0')[0];
    } else if (type === 'x' || type === 'g') {
      const pax = decoder.decode(data);
      const m = pax.match(/\d+ path=([^\n]+)/);
      if (m) paxPath = m[1];
    } else if (type === '0' || type === '\0' || type === '7') {
      const path = paxPath || longName || name;
      entries.push({ path, content: new Blob([data.slice()]), size });
      longName = ''; paxPath = '';
    } else {
      longName = ''; paxPath = '';
    }
    offset = dataStart + Math.ceil(size / 512) * 512;
  }
  return entries;
}

async function gunzip(file) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('这个浏览器不支持解压 GZIP，换个浏览器试试');
  }
  const stream = file.stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

export async function convArchive(file, target, password = '') {
  const ext = getExt(file.name);
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.tar.gz') || lowerName.endsWith('.tgz') || ext === 'tar') {
    const buffer = ext === 'tar' ? await readAB(file) : await gunzip(file);
    const entries = parseTar(buffer);
    if (!entries.length) throw new Error('这个 TAR 包里没有解出文件，可能已损坏');
    return { type: 'extracted', entries };
  }
  if (ext === 'gz') {
    const buffer = await gunzip(file);
    const innerName = file.name.replace(/\.gz$/i, '') || 'extracted';
    return { type: 'extracted', entries: [{ path: innerName, content: new Blob([buffer]), size: buffer.byteLength }] };
  }
  if (ext === 'zip' && target === 'zip') {
    if (typeof JSZip === 'undefined') throw new Error('ZIP 压缩库加载失败，请重试');
    const ab = await readAB(file);
    const zip = await JSZip.loadAsync(ab);
    const out = await zip.generateAsync({ type: 'blob' });
    return out;
  }
  if (ext === 'zip') {
    const zip = await loadZipJs();
    let reader = null;
    try {
      reader = new zip.ZipReader(new zip.BlobReader(file), password ? { password } : undefined);
      const zipEntries = await reader.getEntries();
      const hasEncrypted = zipEntries.some(e => e.encrypted);
      if (hasEncrypted && !password) {
        throw new Error('__ZIP_NEEDS_PASSWORD__');
      }
      const entries = [];
      for (const entry of zipEntries) {
        if (entry.directory) continue;
        let content;
        try {
          content = await entry.getData(new zip.BlobWriter());
        } catch (err) {
          if (entry.encrypted) throw new Error('__ZIP_WRONG_PASSWORD__');
          throw err;
        }
        entries.push({ path: entry.filename, content, size: entry.uncompressedSize });
      }
      return { type: 'extracted', entries };
    } catch (err) {
      if (err && (err.message === '__ZIP_NEEDS_PASSWORD__' || err.message === '__ZIP_WRONG_PASSWORD__')) throw err;
      const msg = String((err && err.message) || err || '');
      if (/invalid password/i.test(msg)) throw new Error('__ZIP_WRONG_PASSWORD__');
      if (/encrypted/i.test(msg)) throw new Error(password ? '__ZIP_WRONG_PASSWORD__' : '__ZIP_NEEDS_PASSWORD__');
      throw err;
    } finally {
      if (reader) { try { await reader.close(); } catch { } }
    }
  }
  throw new Error('仅支持 ZIP / TAR / TAR.GZ / GZ 解压');
}
