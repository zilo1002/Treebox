export const defaultCategories = [
  {
    id: 'text',
    name: '文字工具',
    icon: '📝',
    color: '#6B8F71',
    tools: [
      { id: 'rename', name: '文件批量改名', icon: '📁', type: 'rename', desc: '批量重命名' },
      { id: 'proofread', name: '中文排版检查', icon: '📋', type: 'proofread', desc: '排版检查修复' },
      { id: 'citation', name: '引用助手', icon: '📑', type: 'citation', desc: '参考文献/题注/脚注管理' },
    ]
  },
  {
    id: 'image',
    name: '图片工具',
    icon: '🖼️',
    color: '#C98A4B',
    tools: [
      { id: 'qrcode', name: '二维码', icon: '📱', type: 'qrcode', desc: '生成识别' },
      { id: 'colorpick', name: '取色器', icon: '🎨', type: 'color', desc: '提取颜色' },
      { id: 'imgcompress', name: '图片压缩', icon: '🗜️', type: 'image', desc: '压缩图片' },
    ]
  },
  {
    id: 'daily',
    name: '日常工具',
    icon: '🧰',
    color: '#C1664A',
    tools: [
      { id: 'timer', name: '倒计时', icon: '⏱️', type: 'timer', desc: '计时器' },
      { id: 'random', name: '随机数', icon: '🎲', type: 'random', desc: '生成随机' },
      { id: 'barrage', name: '手持弹幕', icon: '📢', type: 'barrage', desc: '全屏弹幕' },
      { id: 'calc', name: '计算器', icon: '🧮', type: 'calc', desc: '简单计算' },
      { id: 'quark', name: '夸克网盘下载', icon: '⬇️', type: 'formathub', view: 'quark', desc: '分享链接免登录免转存多线程下载' },
      { id: 'habit', name: '习惯打卡', icon: '✅', type: 'habit', desc: '每日打卡与连续天数' },
      { id: 'whitenoise', name: '白噪音', icon: '🌧️', type: 'whitenoise', desc: '雨声海浪助眠' },
      { id: 'pomodoro', name: '番茄钟', icon: '🍅', type: 'pomodoro', desc: '25 分钟专注计时' },
    ]
  },
  {
    id: 'code',
    name: '代码工具',
    icon: '💻',
    color: '#5A7D8A',
    tools: [
      { id: 'codefmt', name: '代码格式化', icon: '📄', type: 'codefmt', desc: '大文件格式化查看' },
      { id: 'jsurl', name: 'JS 网址转换', icon: '🔗', type: 'jsurl', desc: '预览下载 JS 文件' },
      { id: 'codereplace', name: '代码批量替换', icon: '📝', type: 'codereplace', desc: '按行号批量修改' },
    ]
  },
  {
    id: 'formathub',
    name: 'FormatHub',
    icon: '🔄',
    color: '#8A739E',
    tools: [
      { id: 'fh-document', name: '文档与办公文件', icon: '📄', type: 'formathub', view: 'document', desc: 'Word/Excel/TXT/MD 互转' },
      { id: 'fh-image', name: '图像与图片', icon: '🖼️', type: 'formathub', view: 'image', desc: '图片互转 + 视频截取转 GIF' },
      { id: 'fh-ebook', name: '电子书', icon: '📚', type: 'formathub', view: 'ebook', desc: 'EPUB/MOBI/AZW3/PDF 转换' },
      { id: 'fh-data', name: '数据与压缩包', icon: '💾', type: 'formathub', view: 'data', desc: '数据互转 + 任意文件压缩解压' },
      { id: 'fh-pdf', name: 'PDF 工具箱', icon: '📕', type: 'formathub', view: 'pdf', desc: '拆分/合并/水印/加解密' },
      { id: 'fh-github', name: 'GitHub 下载', icon: '🐙', type: 'formathub', view: 'github', desc: 'GitHub/Gitee 文件下载' },
    ]
  },
  {
    id: 'dailynews',
    name: '每日资讯',
    icon: '🗞️',
    color: '#356B57',
    tools: [
      { id: 'news-fashion', name: '时尚资讯', icon: '👗', type: 'dailynews', view: 'fashion', desc: '服装/美妆/配色/绘画/设计/艺术/秀场' },
      { id: 'news-ai', name: 'AI资讯', icon: '🤖', type: 'dailynews', view: 'ai', desc: '资讯/Skill/Prompt/模型/互通/技巧/数据链路' },
      { id: 'news-health', name: '健康资讯', icon: '🌿', type: 'dailynews', view: 'health', desc: '美食/身体/心理（含心理学）' },
      { id: 'news-general', name: '综合资讯', icon: '🧭', type: 'dailynews', view: 'general', desc: '文学与阅读/独立开发与开源/教育与成长/思想与社会/外语学习/生活方式/经济理财' },
    ]
  },
]

export const toolTypeMap = {
  rename: () => import('../tools/RenameTool.vue'),
  proofread: () => import('../tools/ProofreaderTool.vue'),
  citation: () => import('../tools/CitationTool.vue'),
  base64: () => import('../tools/Base64Tool.vue'),
  qrcode: () => import('../tools/QrCodeTool.vue'),
  timer: () => import('../tools/TimerTool.vue'),
  random: () => import('../tools/RandomTool.vue'),
  barrage: () => import('../tools/BarrageTool.vue'),
  color: () => import('../tools/ColorPickerTool.vue'),
  text: () => import('../tools/TextTool.vue'),
  calc: () => import('../tools/DailyToolbox.vue'),
  codefmt: () => import('../tools/CodeFormatTool.vue'),
  jsurl: () => import('../tools/JsUrlTool.vue'),
  codereplace: () => import('../tools/CodeReplaceTool.vue'),
  image: () => import('../tools/ImageTool.vue'),
  formathub: () => import('../tools/FormatHubTool.vue'),
  dailynews: () => import('../tools/DailyNews.vue'),
  habit: () => import('../tools/HabitTool.vue'),
  whitenoise: () => import('../tools/WhiteNoiseTool.vue'),
  pomodoro: () => import('../tools/PomodoroTool.vue'),
}

export const toolIcons = {
  rename: '📁', proofread: '📋', citation: '📑', base64: '🔐', qrcode: '📱', timer: '⏱️', random: '🎲',
  barrage: '📢', color: '🎨', text: '📝', calc: '🧮', image: '🗜️', dailynews: '🗞️', habit: '✅', whitenoise: '🌧️', pomodoro: '🍅',
}

export const toolDescs = {
  rename: '批量重命名', proofread: '排版检查修复', citation: '参考文献管理', base64: '编解码', qrcode: '生成识别', timer: '计时器', random: '生成随机',
  barrage: '全屏弹幕', color: '提取颜色', text: '文本处理', calc: '简单计算', image: '图片处理', dailynews: '每日时尚/AI/健康/综合资讯', habit: '每日打卡与连续天数', whitenoise: '雨声海浪助眠', pomodoro: '25 分钟专注计时',
}
