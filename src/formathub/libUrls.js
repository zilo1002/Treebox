// 离线打包的转换库清单：全部改为 npm 包内文件经 Vite 打进产物（?url），
// 不再从 CDN 拉。UMD 文件以 <script> 方式挂全局（window.PDFLib / window.jspdf /
// window.mammoth 等），与此前 CDN 版是同一份文件，转换器代码不用改。
// APK 与网页版共用这一份清单。
import papaparseUrl from '../../node_modules/papaparse/papaparse.min.js?url';
import jsyamlUrl from '../../node_modules/js-yaml/dist/js-yaml.min.js?url';
import xlsxUrl from '../../node_modules/xlsx/dist/xlsx.full.min.js?url';
import mammothUrl from '../../node_modules/mammoth/mammoth.browser.min.js?url';
import html2canvasUrl from '../../node_modules/html2canvas/dist/html2canvas.min.js?url';
import jspdfUrl from '../../node_modules/jspdf/dist/jspdf.umd.min.js?url';
import pdfLibUrl from '../../node_modules/pdf-lib/dist/pdf-lib.min.js?url';
import fontkitUrl from '../../node_modules/@pdf-lib/fontkit/dist/fontkit.umd.min.js?url';
import pdfjsUrl from '../../node_modules/pdfjs-dist/build/pdf.min.js?url';
import pdfjsWorkerUrl from '../../node_modules/pdfjs-dist/build/pdf.worker.min.js?url';
import jszipUrl from '../../node_modules/jszip/dist/jszip.min.js?url';
import docxUrl from '../../node_modules/docx/build/index.umd.js?url';
import zipJsUrl from '../../node_modules/@zip.js/zip.js/dist/zip-no-worker.min.js?url';
import qpdfJsUrl from '../../node_modules/@neslinesli93/qpdf-wasm/dist/qpdf.js?url';
import qpdfWasmUrl from '../../node_modules/@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url';
import chineseFontUrl from '../assets/fonts/SmileySans-Oblique.ttf?url';

export const LIB_URLS = {
  papaparse: papaparseUrl,
  jsyaml: jsyamlUrl,
  xlsx: xlsxUrl,
  mammoth: mammothUrl,
  html2canvas: html2canvasUrl,
  jspdf: jspdfUrl,
  pdflib: pdfLibUrl,
  fontkit: fontkitUrl,
  pdfjs: pdfjsUrl,
  jszip: jszipUrl,
  docx: docxUrl,
};

export const PDFJS_WORKER_URL = pdfjsWorkerUrl;
export const JSZIP_URL = jszipUrl;
export const ZIPJS_URL = zipJsUrl;
export const QPDF_JS_URL = qpdfJsUrl;
export const QPDF_WASM_URL = qpdfWasmUrl;
export const CHINESE_FONT_URL = chineseFontUrl;
