// 原生桥接（仅 APK 内生效）：网页版全部走 localStorage / <a download> 兜底，行为不变。
// Kotlin 侧见 android/.../NativeBridge.kt：经 JavascriptInterface 注入 BanyanbaumNative。
// - 存储：关键数据同时写原生 SharedPreferences，origin 变化时仍可读回（只留在已失效
//   origin 的 localStorage 里的数据会成为读不到的孤儿数据）
// - 下载：导出文件经原生写入系统「下载/Banyanbaum」，WebView 里 blob+a.click 不会真的下载
// - 文件夹：系统文件夹选择器（ACTION_OPEN_DOCUMENT_TREE）后把整棵树读回成 File 对象，
//   带 webkitRelativePath 与空目录条目，与拖入/系统选择器的形状一致

const nativeBridge = () => {
  try {
    const b = typeof window !== 'undefined' ? window.BanyanbaumNative : null;
    return b && typeof b.saveFile === 'function' ? b : null;
  } catch { return null; }
};

export function isNativeBridge() { return !!nativeBridge(); }

/* ---------------- 存储（同步接口，与 localStorage 同形） ---------------- */

function nativeGet(key) {
  const b = nativeBridge();
  if (!b || typeof b.getItem !== 'function') return null;
  try {
    const v = b.getItem(key);
    return v == null ? null : String(v);
  } catch { return null; }
}

function nativeSet(key, value) {
  const b = nativeBridge();
  if (!b || typeof b.setItem !== 'function') return false;
  try { b.setItem(key, String(value)); return true; } catch { return false; }
}

// 原生优先；原生还没有时把旧 origin 的 localStorage 值迁过来（32 位壳升级第一天）
export function storageGet(key) {
  const fromNative = nativeGet(key);
  if (fromNative != null) return fromNative;
  let legacy = null;
  try { legacy = localStorage.getItem(key); } catch { /* 存储被禁 */ }
  if (legacy != null) { nativeSet(key, legacy); return legacy; }
  return null;
}

export function storageSet(key, value) {
  const ok = nativeSet(key, value);
  try { localStorage.setItem(key, value); } catch { /* 无原生桥时写入失败只影响持久化 */ }
  return ok;
}

export function storageRemove(key) {
  const b = nativeBridge();
  try { if (b && typeof b.removeItem === 'function') b.removeItem(key); } catch { /* 忽略 */ }
  try { localStorage.removeItem(key); } catch { /* 忽略 */ }
}

/* ---------------- 下载 ---------------- */

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result || '');
      const i = s.indexOf(',');
      resolve(i >= 0 ? s.slice(i + 1) : s);
    };
    r.onerror = () => reject(r.error || new Error('读取导出文件失败'));
    r.readAsDataURL(blob);
  });
}

function anchorDownload(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return Promise.resolve(true);
}

const pendingSaves = new Map();

// APK 内经原生写入「下载/Banyanbaum」；网页版回退到原来的锚点下载。返回是否成功发起。
export async function downloadBlob(blob, name) {
  const b = nativeBridge();
  if (!b) return anchorDownload(blob, name);
  const id = 'save' + Date.now() + Math.random().toString(36).slice(2, 8);
  const base64 = await blobToBase64(blob).catch(() => null);
  if (base64 == null) return anchorDownload(blob, name);
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      pendingSaves.delete(id);
      resolve(ok);
    };
    // 单例分发器按 id 路由：并发导出时后发起的不会把先发起的回调顶掉
    // 统一语义：成功 "success" / 失败 "failed" + 错误码（OK/ENCODE_FAILED/PERMISSION_DENIED/
    // MEDIASTORE_INSERT_FAILED/IO_WRITE_FAILED）；本入口无取消路径
    if (!window.__banyanbaumSaveResult) {
      window.__banyanbaumSaveResult = (pid, ok) => {
        const hit = pendingSaves.get(pid);
        if (hit) hit(ok === true || ok === 'success');
      };
    }
    pendingSaves.set(id, finish);
    // 原生侧任何路径都会回调；60s 兜底避免调用方无限等待
    setTimeout(() => finish(false), 60000);
    try {
      b.saveFile(id, name, blob.type || 'application/octet-stream', base64);
    } catch {
      finish(false);
    }
  });
}

/* ---------------- 文件夹选择 ---------------- */

function base64ToBytes(b64) {
  const bin = atob(String(b64 || ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// 返回 null 表示不在 APK 内（调用方回退原有选择框）；返回 entries 表示原生选择完成；
// 用户取消返回空数组 []（与系统选择器取消后不再弹选择框的行为一致）
export function pickFolderNative() {
  const b = nativeBridge();
  if (!b || typeof b.pickFolder !== 'function') return Promise.resolve(null);
  const id = 'folder' + Date.now() + Math.random().toString(36).slice(2, 8);
  return new Promise((resolve, reject) => {
    window.__banyanbaumFolderError = (pid, code, message) => {
      if (pid !== id) return;
      const err = new Error(message || '读取文件夹失败');
      err.code = code || 'READ_FAILED';
      reject(err);
    };
    window.__banyanbaumFolderPicked = (pid) => {
      if (pid !== id) return;
      try {
        const raw = b.getFolderPayload(id);
        try { b.clearFolderPayload(id); } catch { /* 忽略 */ }
        const payload = JSON.parse(raw || '[]');
        const list = Array.isArray(payload) ? payload : (payload.entries || []);
        const problems = Array.isArray(payload) ? [] : (payload.problems || []);
        const entries = list.map((it) => {
          if (it.isDir) return { path: it.path, isDir: true, file: null, zipEntry: null };
          const f = new File([base64ToBytes(it.data)], it.name || String(it.path || '').split('/').pop(), { type: it.mime || '' });
          try { Object.defineProperty(f, 'webkitRelativePath', { value: it.path }); } catch { /* 只读属性兜底走 path 字段 */ }
          return { path: it.path, isDir: false, file: f, zipEntry: null };
        });
        // 逐文件的问题（权限撤销/读取失败/跳过非普通文件）挂在结果上，调用方按需提示
        entries.problems = problems;
        resolve(entries);
      } catch (e) { reject(e); }
    };
    window.__banyanbaumFolderCancelled = (pid) => {
      if (pid === id) resolve([]);
    };
    try { b.pickFolder(id); } catch (e) { reject(e); }
  });
}

/* ---------------- 首次启动迁移（覆盖升级到新版时在挂载前执行一次） ---------------- */

// 已知键之外的 toolbox_/treebox-/formathub- 前缀键一并扫，避免将来加键漏迁
const MIGRATE_PREFIXES = ['toolbox_', 'toolbox-', 'treebox-', 'formathub-'];
const MIGRATE_KEYS = [
  'toolbox_v1', 'toolbox_locale',
  'treebox-daily-favorites-v1', 'treebox-calc-history', 'treebox-live-rates',
  'formathub-raw-mirror',
];

export function migrateStoredKeys() {
  if (!nativeBridge()) return 0;
  const keys = new Set(MIGRATE_KEYS);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && MIGRATE_PREFIXES.some(pre => k.startsWith(pre))) keys.add(k);
    }
  } catch { /* 存储不可读时跳过 */ }
  let migrated = 0;
  for (const k of keys) {
    try {
      if (nativeGet(k) == null) {
        const v = localStorage.getItem(k);
        if (v != null && nativeSet(k, v)) migrated++;
      }
    } catch { /* 单键失败不影响其余 */ }
  }
  return migrated;
}
