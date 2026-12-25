// 网页版本地存储与下载：设置、收藏等存浏览器 localStorage，导出走 <a download>。
// 接口与旧原生桥时期保持同形（storageGet/storageSet/downloadBlob），调用方无需区分环境。

export function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function storageSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}

export function storageRemove(key) {
  try { localStorage.removeItem(key); } catch { /* 存储被禁时忽略 */ }
}

export function downloadBlob(blob, name) {
  return Promise.resolve().then(() => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  });
}
