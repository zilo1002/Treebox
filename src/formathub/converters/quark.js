// 夸克网盘分享下载：游客身份解析公开分享，不登录、不转存。
// 三步：取 stoken -> 列目录 -> 取 CDN 直链。API 经自有 Cloudflare
// Worker 中转（浏览器直连被 CORS 拦），文件本身从夸克 CDN 直下。
// workers.dev 在大陆常被墙，主用 Supabase Edge Function，Worker 作备用
const PROXIES = [
  'https://quark-proxy.netlify.app',
  'https://zscufffvgxyjikhqfzar.supabase.co/functions/v1/quark-proxy',
  'https://quark-share-proxy.liuziyi2333.workers.dev',
];

export function parseQuarkShare(text) {
  const s = String(text || '');
  const m = s.match(/pan\.quark\.cn\/s\/([A-Za-z0-9]+)/);
  if (!m) return null;
  let passcode = '';
  const pwd = s.match(/[?&]pwd=([A-Za-z0-9]{4})/) || s.match(/提取码[:：\s]*([A-Za-z0-9]{4})/);
  if (pwd) passcode = pwd[1];
  return { pwdId: m[1], passcode };
}

async function api(path, { method = 'GET', body, params } = {}) {
  let res = null;
  let lastErr = null;
  for (const proxy of PROXIES) {
    const url = new URL(proxy + path);
    if (params) for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      res = await fetch(url.toString(), {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (res.ok) break;
      lastErr = new Error('HTTP ' + res.status);
      res = null;
    } catch (e) {
      lastErr = e;
      res = null;
    }
  }
  if (!res) throw new Error('解析服务连不上（网络或代理被拦），稍后再试');
  const data = await res.json().catch(() => null);
  if (!data) throw new Error('夸克接口返回异常，稍后再试');
  if (data.code !== 0) {
    const msg = data.message || '';
    if (/passcode|提取码|密码/i.test(msg)) throw new Error('提取码不对，或者这个分享需要提取码');
    if (/expired|失效|不存在|not found/i.test(msg)) throw new Error('这个分享已失效或不存在');
    throw new Error('解析失败：' + (msg || data.code));
  }
  return data.data;
}

export async function quarkShareToken(pwdId, passcode) {
  const data = await api('/token', { method: 'POST', body: { pwd_id: pwdId, passcode: passcode || '' } });
  return { stoken: data.stoken, title: data.title || '' };
}

export async function quarkList(pwdId, stoken, pdirFid = '0', shareFidToken = '') {
  const items = [];
  let page = 1;
  for (;;) {
    const data = await api('/detail', {
      params: {
        pr: 'ucpro', fr: 'pc', pwd_id: pwdId, stoken,
        pdir_fid: pdirFid, force: '0', _page: String(page), _size: '100',
        ...(shareFidToken ? { share_fid_token: shareFidToken } : {}),
      },
    });
    const list = data.list || [];
    for (const f of list) {
      items.push({
        fid: f.fid,
        name: f.file_name,
        size: f.size || 0,
        dir: !!f.dir,
        shareFidToken: f.share_fid_token || '',
      });
    }
    if (list.length < 100) break;
    page++;
    if (page > 20) break;
  }
  return items;
}

export async function quarkDirectUrl(pwdId, stoken, file) {
  const data = await api('/preview', {
    params: {
      pr: 'ucpro', fr: 'h5', pwd_id: pwdId, stoken,
      fid: file.fid, fid_token: file.shareFidToken || '',
    },
  });
  if (!data.download_url) throw new Error('没拿到直链，这个文件可能不支持游客下载');
  return data.download_url;
}

// 多连接分片下载：CDN 支持 Range 且允许跨域，8 路并行拼回完整文件。
// 速度取决于 CDN 对单连接的限速策略，多开连接通常能跑满带宽。
export async function downloadMultiRange(url, size, fileName, onProgress, signal) {
  const CONNECTIONS = 8;
  const CHUNK = 4 * 1024 * 1024;
  const totalChunks = Math.ceil(size / CHUNK);
  const parts = new Array(totalChunks);
  let next = 0;
  let done = 0;
  const started = Date.now();
  async function worker() {
    for (;;) {
      const i = next++;
      if (i >= totalChunks) return;
      const start = i * CHUNK;
      const end = Math.min(size - 1, start + CHUNK - 1);
      let lastErr = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await fetch(url, { headers: { Range: `bytes=${start}-${end}` }, signal });
          if (res.status !== 206 && res.status !== 200) throw new Error('HTTP ' + res.status);
          parts[i] = await res.arrayBuffer();
          lastErr = null;
          break;
        } catch (e) {
          if (signal && signal.aborted) throw new Error('已取消');
          lastErr = e;
          await new Promise(r => setTimeout(r, 800 * (attempt + 1)));
        }
      }
      if (lastErr) throw new Error('下载中断：' + (lastErr.message || lastErr));
      done += parts[i].byteLength;
      if (onProgress) {
        const secs = (Date.now() - started) / 1000;
        onProgress(done, size, secs > 0 ? done / secs : 0);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONNECTIONS, totalChunks) }, worker));
  return new Blob(parts, { type: 'application/octet-stream' });
}

// 直连探活：CDN 跨域放行不稳定，被拦时走 Netlify 中转（免费 100GB/月，
// 不吃 Supabase 的 5GB 额度）
export async function quarkDownloadUrl(directUrl) {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(directUrl, { headers: { Range: 'bytes=0-0' }, signal: ctrl.signal });
    clearTimeout(timer);
    if (res.status === 206 || res.status === 200) return directUrl;
  } catch { /* 直连被跨域拦 */ }
  return PROXIES[0] + '/download?url=' + encodeURIComponent(directUrl);
}
