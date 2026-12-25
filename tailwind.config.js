/** FormatHub 界面（src/formathub/main.js 的模板字符串）用的 Tailwind 配置。
    类名扫描含 .js 模板字符串；动态拼接的颜色类用 safelist 兜底。 */
export default {
  content: [
    './index.html',
    './src/formathub/**/*.{js,vue}',
  ],
  corePlugins: { preflight: false },
  safelist: [
    { pattern: /bg-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-500\/10/ },
  ],
};
