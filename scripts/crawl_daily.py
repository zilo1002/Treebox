#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Banyanbaum 每日资讯爬虫（无付费 API，Python 标准库）。

规则见 docs/daily-news-rules.md，要点：
- 四区 时尚/AI/健康/综合，大类/子分类全部呈现不轮换，配色八类全在；
- 每子分类每天目标 3 条；抓取失败/原文为空/重复就丢掉换源，最多换源 3 轮，
  仍不足标注「来源不足（换源试了 3 轮）」，不编造、不拿旧内容充数；
- 来源路线：公开资讯检索 RSS（Bing News RSS）发现中文来源，再抓出版社原文页
  提取正文段落；正文提取失败（空/过短/反爬拦截页/页脚废话）先重试一次，
  仍失败就丢掉换源，绝不拿 RSS 摘要冒充原文；原文页本身确实短的正文才标节选；
- 新鲜度：硬门槛近一个月——日期未知（RSS 与原文页都读不到）、未来日期或
  超过 30 天的候选一律不收，3 轮换源试完仍不足就如实标来源不足，不拿旧文补位；
  图片候选增加 srcset 大图与 JSON-LD 图，
  AVIF/HEIC 可解析尺寸，仍只显示合格图；配色候选按标题/摘要的颜色信号加分，
跨日去重带上最近 7 天归档；长文存提取到的全文不再截断（存量旧截断才标 truncated）。
- 外文条目无法可靠翻译时不入库，换中文源（中文占比过滤）；
- 当天已完成直接跳过不重复抓；当天未完成时只补不足的子分类。

用法：
  python3 scripts/crawl_daily.py            # 今天没跑完才跑
  python3 scripts/crawl_daily.py --force    # 强制重跑今天全部子分类
  python3 scripts/crawl_daily.py --only 绘画,秀场   # 只跑指定大类（调试）
输出：public/data/daily.json（内嵌最近7天轻量归档 archive 与本周整理 weekly，
因为 Actions 只提交 daily.json，内嵌才能跨天积累；同时生成独立的
public/data/archive.json 与 public/data/weekly.json 供查看）。
"""
import argparse
import concurrent.futures as cf
import datetime as dt
import hashlib
import html
import json
import os
import re
import struct
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "public", "data", "daily.json")
ARCHIVE_PATH = os.path.join(ROOT, "public", "data", "archive.json")
WEEKLY_PATH = os.path.join(ROOT, "public", "data", "weekly.json")
ARCHIVE_DAYS = 7
TZ = dt.timezone(dt.timedelta(hours=8))  # Asia/Shanghai
TARGET = 3
MAX_ROUNDS = 3
FRESH_MAX_AGE_DAYS = 30  # 近一个月硬门槛：超期、未来、日期未知一律不收
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/126.0 Safari/537.36")

# ---------------------------------------------------------------- 分类与检索词
# 结构：区 -> 大类 -> 子分类 -> (检索词列表[每轮一个], 相关性关键词[, 标题排除词])
# 第 4 元可选：标题命中任一排除词的候选直接丢弃换源（经济理财荐股喊单、营销软文）。
# 检索词第 1 轮用第一个，补不满时第 2/3 轮换后面的词（换源）。
TAXONOMY = [
    ("fashion", "时尚", [
        ("服装", [
            ("日常穿搭", ["日常穿搭 技巧", "通勤穿搭 搭配", "穿搭 指南 趋势"], ["穿搭", "搭配", "通勤"]),
            ("街头风格", ["街头风格 穿搭", "街头潮流 服饰", "街头风 时尚"], ["街头", "潮流", "穿搭"]),
            ("复古穿搭", ["复古穿搭 搭配", "复古风 服装 趋势", "vintage 穿搭"], ["复古", "穿搭", "vintage"]),
            ("极简穿搭", ["极简穿搭 搭配", "极简风 服装", "简约穿搭 技巧"], ["极简", "简约", "穿搭"]),
            ("礼服晚装", ["礼服 晚装 设计", "晚礼服 趋势", "红毯 礼服"], ["礼服", "晚装", "红毯"]),
            ("面料工艺", ["服装面料 工艺", "面料 创新 纺织", "新型面料 服装"], ["面料", "纺织", "工艺"]),
        ]),
        ("美妆", [
            ("底妆", ["底妆 技巧 粉底", "底妆 教程 美妆", "粉底液 测评"], ["底妆", "粉底", "遮瑕"]),
            ("眼妆", ["眼妆 教程 技巧", "眼影 妆容 趋势", "眼线 眼妆"], ["眼妆", "眼影", "眼线"]),
            ("唇妆", ["唇妆 口红 趋势", "口红 色号 推荐", "唇釉 测评"], ["唇", "口红", "唇釉"]),
            ("护肤", ["护肤 技巧 研究", "护肤品 成分", "皮肤护理 指南"], ["护肤", "皮肤", "成分"]),
            ("发型", ["发型 趋势 造型", "流行发型 设计", "烫发 染发 趋势"], ["发型", "烫发", "染发"]),
            ("香氛", ["香水 香氛 趋势", "香氛 新品 发布", "调香 香水"], ["香水", "香氛", "调香"]),
        ]),
        ("配色", [
            ("装修配色", ["装修配色 搭配", "家居配色 设计", "室内色彩搭配"], ["装修", "家居", "配色", "室内"]),
            ("摄影配色", ["摄影 色彩搭配", "摄影 色调 后期", "照片 色彩 构图"], ["摄影", "色调", "色彩"]),
            ("主题配色", ["主题色彩 设计配色", "色彩搭配 方案 设计", "配色灵感 色卡"], ["配色", "色彩", "色卡"]),
            ("绘画配色", ["绘画 色彩搭配", "画画 配色 技巧", "色彩理论 绘画"], ["绘画", "配色", "色彩"]),
            ("UI/App配色", ["UI设计 配色", "App界面 色彩设计", "界面配色 趋势"], ["UI", "界面", "配色", "App"]),
            ("场景配色", ["场景设计 色彩", "舞台美术 色彩", "空间色彩 设计"], ["场景", "色彩", "空间"]),
            ("动画配色", ["动画 色彩设计", "动画美术 色彩", "动漫 配色"], ["动画", "色彩", "配色"]),
            ("节日配色", ["节日 色彩搭配", "节日装饰 配色", "节庆 色彩 设计"], ["节日", "节庆", "配色", "色彩"]),
        ]),
        ("绘画", [
            ("油画", ["油画 展览 作品", "油画家 创作", "油画 技法"], ["油画"]),
            ("水彩", ["水彩画 作品 展览", "水彩 技法 教程", "水彩画家"], ["水彩"]),
            ("插画", ["插画 设计 作品", "插画师 创作", "插画 展览"], ["插画"]),
            ("国画", ["国画 展览 作品", "中国画 创作", "水墨画 展览"], ["国画", "中国画", "水墨"]),
            ("版画", ["版画 展览 作品", "版画艺术 创作", "木刻版画"], ["版画", "木刻"]),
            ("速写", ["速写 绘画 技巧", "速写 作品 展览", "素描 速写 教程"], ["速写", "素描"]),
        ]),
        ("设计", [
            ("平面设计", ["平面设计 趋势", "平面设计 作品", "视觉设计 案例"], ["平面设计", "视觉设计"]),
            ("字体设计", ["字体设计 新字体", "字库 字体 发布", "汉字字体 设计"], ["字体", "字库"]),
            ("包装设计", ["包装设计 案例", "产品包装 设计趋势", "品牌包装 设计"], ["包装"]),
            ("海报设计", ["海报设计 作品", "海报 视觉设计", "电影海报 设计"], ["海报"]),
            ("品牌设计", ["品牌设计 案例", "品牌视觉 升级", "LOGO设计 品牌"], ["品牌", "LOGO", "标志"]),
            ("空间设计", ["空间设计 案例", "室内空间 设计", "展厅空间 设计"], ["空间设计", "室内设计", "展厅"]),
        ]),
        ("艺术", [
            ("当代艺术", ["当代艺术 展览", "当代艺术 作品 展览", "青年艺术家 展览"], ["当代艺术", "展览", "艺术家"]),
            ("数字艺术", ["数字艺术 展览", "新媒体艺术 展览", "AI艺术 数字艺术 作品"], ["数字艺术", "新媒体艺术"]),
            ("艺术评论", ["艺术评论 当代艺术", "展览 评论 艺术", "艺术批评 评论"], ["艺术评论", "评论", "展览"]),
        ]),
        ("秀场", [
            ("时装周", ["时装周 秀场 发布", "时装周 新款", "中国国际时装周"], ["时装周", "秀场"]),
            ("高级定制", ["高级定制 时装 发布", "高定秀 礼服", "高级定制 品牌"], ["高级定制", "高定"]),
            ("成衣发布", ["时装 成衣 发布会", "新款成衣 发布 品牌", "服装新品发布秀"], ["成衣", "发布", "时装"]),
            ("后台花絮", ["时装周 后台 花絮", "秀场后台 模特", "时装秀 后台"], ["后台", "秀场", "时装周"]),
            ("街拍造型", ["时装周 街拍 造型", "时尚街拍 穿搭", "街拍 造型 趋势"], ["街拍", "造型"]),
        ]),
    ]),
    ("ai", "AI", [
        ("资讯", [
            ("模型发布", ["AI大模型 发布", "大模型 新版本 发布", "大语言模型 发布 更新"], ["大模型", "模型", "发布"]),
            ("产品动态", ["AI产品 发布 更新", "人工智能 应用 上线", "AI工具 新功能"], ["AI", "人工智能", "产品"]),
            ("行业动态", ["人工智能 行业 动态", "AI产业 政策 市场", "人工智能 公司 投资"], ["人工智能", "AI", "行业"]),
        ]),
        ("Skill", [
            ("编程技能", ["AI编程 工具 技巧", "Claude Code 使用技巧", "AI写代码 效率"], ["编程", "代码", "Claude", "Cursor"]),
            ("办公技能", ["AI办公 效率 技巧", "AI 文档 PPT 工具", "智能办公 应用"], ["办公", "效率", "文档"]),
            ("创作技能", ["AI创作 工具 技巧", "AI写作 辅助", "AI生成 内容创作"], ["创作", "写作", "生成"]),
        ]),
        ("Prompt", [
            ("写作Prompt", ["提示词 写作 AI 技巧", "ChatGPT 写作提示词", "AI提示词 模板"], ["提示词", "Prompt", "写作"]),
            ("编程Prompt", ["编程 提示词 AI", "代码生成 提示词", "AI编程 提示词技巧"], ["提示词", "编程", "代码"]),
            ("图像视频Prompt", ["AI绘画 提示词 技巧", "AI视频 生成 提示词", "文生图 提示词"], ["提示词", "AI绘画", "文生图", "AI视频"]),
        ]),
        ("模型", [
            ("闭源模型", ["GPT Claude Gemini 大模型 发布", "闭源大模型 更新", "OpenAI Anthropic 模型"], ["GPT", "Claude", "Gemini", "大模型"]),
            ("开源模型", ["开源大模型 发布", "开源模型 权重 发布", "国产开源大模型"], ["开源", "模型"]),
            ("多模态模型", ["多模态大模型 发布", "多模态 AI 模型", "视觉语言模型"], ["多模态", "模型"]),
        ]),
        ("AI互通", [
            ("MCP", ["MCP协议 AI工具", "Model Context Protocol MCP", "MCP 服务器 工具"], ["MCP"]),
            ("API与工具调用", ["AI API 工具调用", "大模型 API 接口 更新", "Function Calling 工具调用"], ["API", "工具调用", "接口"]),
            ("Agent互通", ["AI Agent 协议 互通", "智能体 协作 框架", "Agent 框架 开源"], ["Agent", "智能体"]),
        ]),
        ("AI小技巧", [
            ("效率技巧", ["AI效率 技巧 方法", "用AI提升效率", "AI工具 省时间 技巧"], ["AI", "效率", "技巧"]),
            ("学习技巧", ["AI学习 技巧 方法", "用AI学习 辅导", "AI辅助 学习"], ["AI", "学习"]),
            ("创作技巧", ["AI创作 技巧 灵感", "AI辅助 创作 方法", "AI生成 创意"], ["AI", "创作", "创意"]),
        ]),
        ("数据链路", [
            ("RAG检索", ["RAG 检索增强 生成", "RAG 知识库 优化", "检索增强 大模型"], ["RAG", "检索"]),
            ("向量与数据处理", ["向量数据库 AI 应用", "数据处理 大模型 训练", "向量检索 技术"], ["向量", "数据"]),
            ("评估与观测", ["大模型 评估 基准", "LLM 评测 排行榜", "AI模型 观测 监控"], ["评估", "评测", "基准", "观测"]),
        ]),
    ]),
    ("health", "健康", [
        ("美食", [
            ("营养饮食", ["营养饮食 健康 研究", "膳食指南 营养", "均衡饮食 健康"], ["营养", "膳食", "饮食"]),
            ("健康食谱", ["健康食谱 做法", "低脂食谱 健康餐", "家常健康菜 谱"], ["食谱", "健康餐", "菜谱"]),
            ("时令食材", ["时令食材 健康", "应季蔬菜 营养", "时令水果 营养"], ["时令", "应季", "食材"]),
        ]),
        ("身体", [
            ("运动健身", ["运动健身 健康 研究", "健身 训练 方法", "有氧运动 健康益处"], ["运动", "健身", "训练"]),
            ("睡眠恢复", ["睡眠 健康 研究", "改善睡眠 方法", "睡眠质量 恢复"], ["睡眠"]),
            ("体态拉伸", ["拉伸 体态 改善", "体态矫正 训练", "久坐 拉伸 放松"], ["拉伸", "体态", "久坐"]),
        ]),
        ("心理", [
            ("压力管理", ["心理压力 缓解 研究", "压力管理 方法", "减压 心理 健康"], ["压力", "减压", "心理"]),
            ("情绪调节", ["情绪调节 心理 方法", "情绪管理 心理学", "焦虑 情绪 缓解"], ["情绪", "焦虑", "心理"]),
            ("正念放松", ["正念 放松 研究", "正念冥想 健康", "冥想 放松 方法"], ["正念", "冥想", "放松"]),
            ("认知心理学", ["认知心理学 研究", "认知科学 心理学 研究", "心理学 研究 进展"], ["认知", "心理学"]),
            ("心理学研究", ["心理学 研究 发现", "心理学科 研究 进展", "行为科学 研究 发现"], ["心理学", "行为"]),
            ("行为与习惯", ["习惯养成 心理学", "行为心理学 习惯 形成", "行为改变 心理学"], ["行为", "习惯", "心理"]),
        ]),
    ]),
    ("general", "综合", [
        ("文学与阅读", [
            ("深度阅读", ["深度阅读 书评", "深度阅读 方法 阅读理解", "读书 笔记 深度 阅读"], ["阅读", "书评", "读书"]),
            ("新书与书评", ["新书 书评", "新书推荐 书评", "小说 书评 新书"], ["新书", "书评", "小说"]),
            ("出版动态", ["出版动态 新书出版", "出版社 新书 发布", "出版 行业 动态"], ["出版", "新书", "出版社"]),
        ]),
        ("独立开发与开源", [
            ("开源项目", ["开源项目 发布 GitHub", "开源项目 更新 发布", "国产开源项目 发布"], ["开源", "GitHub", "项目"]),
            ("独立开发", ["独立开发 开发者", "独立开发者 产品 故事", "个人开发者 独立开发"], ["独立开发", "开发者", "独立"]),
            ("开发工具与框架", ["开发工具 新版本 发布", "编程框架 发布 更新", "开发者工具 开源 发布"], ["开发工具", "框架", "编程"]),
        ]),
        ("教育与成长", [
            ("学习方法", ["学习方法 技巧", "高效学习 方法", "学习 笔记 方法"], ["学习", "方法"]),
            ("教育观察", ["教育 观察 讨论", "学校教育 观察", "高等教育 观察"], ["教育", "学校", "高校"]),
            ("职业与成长", ["职业发展 个人成长 方法", "职业成长 能力提升", "个人成长 职业发展"], ["成长", "职业", "能力"]),
        ]),
        ("思想与社会", [
            ("社会观察", ["社会观察 评论", "社会现象 评论 观察", "城市 社会 观察"], ["社会", "观察", "评论"]),
            ("哲学与思想", ["哲学 思想 文章", "哲学 评论 思考", "思想 文化 评论"], ["哲学", "思想"]),
            ("文化评论", ["文化评论 社会", "文化现象 评论", "文艺评论 文化"], ["文化", "评论"]),
        ]),
        ("外语学习", [
            ("英语学习", ["英语学习 方法 技巧", "英语 学习 经验 方法", "英语发音 学习技巧"], ["英语", "学习"]),
            ("德语学习", ["德语学习", "德语 发音 语法 学习", "德语 学习 方法 技巧"], ["德语"], ["限时优惠", "折扣码", "优惠券", "扫码领取", "加微信", "点击领取", "免费领取"]),
            ("语言学习方法", ["外语学习 方法 经验", "语言学习 方法", "语言学习 经验 分享"], ["语言学习", "外语", "学习"]),
        ]),
        ("生活方式", [
            ("日常生活", ["日常生活 生活方式", "生活方式 观察", "日常 生活 习惯"], ["生活", "日常"], ["限时优惠", "折扣码", "优惠券", "扫码领取", "加微信", "点击领取", "免费领取"]),
            ("城市与居住", ["城市生活 居住", "住房 居住 生活", "城市更新 生活"], ["城市", "居住", "住房"]),
            ("日常美学与消费观察", ["日常美学 生活", "消费观察 生活方式", "慢生活 美学"], ["美学", "消费", "生活"], ["限时优惠", "折扣码", "优惠券", "扫码领取", "加微信", "点击领取", "免费领取"]),
        ]),
        ("经济理财", [
            ("宏观经济", ["宏观经济 解读 中国经济", "经济数据 解读 PMI", "央行 货币政策 解读"], ["经济", "宏观", "政策", "数据"], ["荐股", "喊单", "必涨", "稳赚", "保收益", "内幕消息", "股票推荐", "金股推荐", "明日金股", "涨停预测", "必涨停", "跟着老师买", "炒股群", "带你赚钱", "牛股推荐", "免费荐股"]),
            ("行业与公司分析", ["产业 趋势 解读", "行业分析 公司", "上市公司 业绩 解读"], ["行业", "公司", "产业"], ["荐股", "喊单", "必涨", "稳赚", "保收益", "内幕消息", "股票推荐", "金股推荐", "明日金股", "涨停预测", "必涨停", "跟着老师买", "炒股群", "带你赚钱", "牛股推荐", "免费荐股"]),
            ("投资原理", ["投资原理 资产配置", "资产配置 投资 理财", "长期投资 原理 方法"], ["投资", "资产配置", "理财"], ["荐股", "喊单", "必涨", "稳赚", "保收益", "内幕消息", "股票推荐", "金股推荐", "明日金股", "涨停预测", "必涨停", "跟着老师买", "炒股群", "带你赚钱", "牛股推荐", "免费荐股"]),
            ("个人财务与记账", ["个人财务 记账 理财", "家庭理财 记账 方法", "个人理财 基础 知识"], ["理财", "记账", "财务"], ["荐股", "喊单", "必涨", "稳赚", "保收益", "内幕消息", "股票推荐", "金股推荐", "明日金股", "涨停预测", "必涨停", "跟着老师买", "炒股群", "带你赚钱", "牛股推荐", "免费荐股"]),
        ]),
    ]),
]

# 内容农场/低质域名黑名单（命中直接丢弃换源）
# 经济理财标题排除：荐股喊单/保收益类无效内容；营销软文标题排除（生活方式等用）。
FINANCE_EXCLUDE_TITLE_WORDS = ("荐股", "喊单", "必涨", "稳赚", "保收益", "内幕消息",
    "股票推荐", "金股推荐", "明日金股", "涨停预测", "必涨停", "跟着老师买",
    "炒股群", "带你赚钱", "牛股推荐", "免费荐股")
MARKETING_EXCLUDE_TITLE_WORDS = ("限时优惠", "折扣码", "优惠券", "扫码领取",
    "加微信", "点击领取", "免费领取")
DOMAIN_DENY = ("baijiahao.baidu.com", "mbd.baidu.com", "haokan.baidu.com",
               "www.iesdouyin.com", "v.douyin.com", "www.xiaohongshu.com")
SOURCE_NAMES = {
    "sohu.com": "搜狐", "news.qq.com": "腾讯新闻", "sina.com.cn": "新浪",
    "36kr.com": "36氪", "csdn.net": "CSDN", "ifeng.com": "凤凰网",
    "chinanews.com": "中新网", "ithome.com": "IT之家", "163.com": "网易",
    "people.com.cn": "人民网", "xinhuanet.com": "新华网", "cctv.com": "央视网",
    "thepaper.cn": "澎湃新闻", "jiemian.com": "界面新闻", "yicai.com": "第一财经",
    "ebiotrade.com": "生物探索", "epochtimes.com": "大纪元", "zol.com.cn": "中关村在线",
    "pconline.com.cn": "太平洋电脑网", "vogue.com.cn": "VOGUE时尚网",
}
BOILERPLATE = ("责任编辑", "版权所有", "扫码关注", "关注公众号", "点击查看",
               "原标题", "本文来源", "转载请", "免责声明", "广告", "下载APP",
               "打开APP", "查看更多", "相关阅读", "推荐阅读",
               "违法和不良信息", "不良信息举报", "举报电话", "ICP备",
               "信息网络传播视听节目许可证", "广播电视节目制作",
               "内容正在升级", "升级改造中", "网站升级", "页面升级中",
               "系统正在检测", "当前网络环境", "访问过于频繁", "请求过于频繁",
               "安全验证", "人机验证", "滑动验证", "完成验证", "请稍后重试")
# 反爬拦截/升级改造页的强特征：真实正文里极少出现，命中直接判废换源。
BLOCK_PAGE_MARKERS = ("系统正在检测当前网络环境", "正在检测当前网络环境",
                      "内容正在升级改造", "网站升级改造", "页面升级中",
                      "访问过于频繁", "请求过于频繁", "触发访问限制",
                      "人机验证", "滑动验证码", "安全验证",
                      "完成验证后继续", "访问被拒绝", "Access Denied",
                      "403 Forbidden")
# 页脚废话特征：只在短文本（<180 字）时据此判废，长文里出现备案号等不整段误杀。
FOOTER_MARKERS = ("违法和不良信息", "不良信息举报", "举报电话", "ICP备",
                  "信息网络传播视听节目许可证", "广播电视节目制作",
                  "版权所有", "责任编辑")


def is_block_page(text):
    """反爬拦截页/升级改造页/纯页脚废话判废；真实长文不受页脚词影响。"""
    t = text or ""
    # 强特征只判短拦截页：长文里提到「安全验证/403」可能是正文话题，不误杀。
    if len(t) < 500 and any(m in t for m in BLOCK_PAGE_MARKERS):
        return True
    return len(t) < 180 and any(m in t for m in FOOTER_MARKERS)


def fresh_window_ok(pub_date, today):
    """近一个月硬门槛：日期可核实、非未来、距今 ≤30 天才算过。"""
    if pub_date is None or today is None:
        return False
    age = (today - pub_date).days
    return 0 <= age <= FRESH_MAX_AGE_DAYS


def stored_item_fresh(it, today):
    """存量条目（已入库 dict）是否仍在近一个月窗口内且日期可核实。"""
    if not it.get("dateKnown"):
        return False
    try:
        d = dt.date.fromisoformat((it.get("publishedAt") or "")[:10])
    except ValueError:
        return False
    return fresh_window_ok(d, today)


def http_get(url, timeout=12):
    req = urllib.request.Request(url, headers={
        "User-Agent": UA,
        "Accept-Language": "zh-CN,zh;q=0.9",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    })
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read(1_500_000)
        charset = r.headers.get_content_charset()
    if not charset:
        m = re.search(rb'charset=["\']?([\w-]+)', raw[:4000], re.I)
        charset = m.group(1).decode("ascii", "ignore") if m else "utf-8"
    try:
        return raw.decode(charset, "ignore")
    except (LookupError, UnicodeDecodeError):
        return raw.decode("utf-8", "ignore")


# ---------------------------------------------------------------- 图片质量
# 宁缺毋滥：横幅/低清/小图/logo 不显示，丑图淘汰换下一候选，没有合格图就无图。
_BAD_IMG_RE = re.compile(
    r"(logo|banner|qrcode|qr_code|二维码|sprite|placeholder|favicon|avatar|"
    r"pingfangdi-default|[-_/]default\.(?:png|jpe?g|webp)(?:[?#]|$)|"
    r"(^|[/_\-.])(ad|ads|icon|qr)([/_\-.]|$))", re.I)
_IMG_Q_CACHE = {}
# 带密钥 ID 的签名图（腾讯云 COS 的 q-ak=AKID…、AWS 的 x-amz-credential 等）：
# 入库会触发仓库密钥扫描拦截，签名过期后图也打不开，直接当坏图淘汰。
_CRED_URL_RE = re.compile(
    r"(AKID[0-9A-Za-z]{16,}|AKIA[0-9A-Z]{16}|"
    r"[?&](?:q-ak|x-amz-credential|AWSAccessKeyId)=)", re.I)
MIN_IMG_W, MIN_IMG_H = 600, 338
MIN_IMG_BYTES = 15000


def image_url_has_credential(url):
    return bool(url) and bool(_CRED_URL_RE.search(urllib.parse.unquote(url)))


def image_url_bad(url):
    if not url:
        return False
    u = urllib.parse.unquote(url)
    return bool(_BAD_IMG_RE.search(u) or _CRED_URL_RE.search(u))


def _fetch_image_bytes(url, limit=262144):
    req = urllib.request.Request(url, headers={
        "User-Agent": UA, "Accept": "image/avif,image/webp,image/*,*/*;q=0.8"})
    with urllib.request.urlopen(req, timeout=10) as r:
        total = r.headers.get("Content-Length")
        data = r.read(limit + 1)
    return data, (int(total) if total and total.isdigit() else None)


def parse_image_size(data):
    """标准库解析 jpeg/png/webp/gif 尺寸，返回 (宽, 高) 或 None。"""
    try:
        if data[:8] == b"\x89PNG\r\n\x1a\n" and data[12:16] == b"IHDR":
            return struct.unpack(">II", data[16:24])
        if data[:6] in (b"GIF87a", b"GIF89a"):
            return struct.unpack("<HH", data[6:10])
        if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
            kind = data[12:16]
            if kind == b"VP8X":
                w = int.from_bytes(data[24:27], "little") + 1
                h = int.from_bytes(data[27:30], "little") + 1
                return w, h
            if kind == b"VP8L":
                bits = int.from_bytes(data[21:25], "little")
                return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
            if kind == b"VP8 ":
                w = struct.unpack("<H", data[26:28])[0] & 0x3FFF
                h = struct.unpack("<H", data[28:30])[0] & 0x3FFF
                return w, h
            return None
        if b"ispe" in data[:8192]:  # AVIF/HEIC：ispe 框里是宽高
            i = data.find(b"ispe")
            if i + 16 <= len(data):
                w, h = struct.unpack(">II", data[i + 8:i + 16])
                if w and h:
                    return w, h
        if data[:2] == b"\xff\xd8":  # JPEG：找 SOF 段
            i = 2
            while i + 9 < len(data):
                if data[i] != 0xFF:
                    i += 1
                    continue
                marker = data[i + 1]
                if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
                    i += 2
                    continue
                seg_len = struct.unpack(">H", data[i + 2:i + 4])[0]
                if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7,
                              0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
                    h, w = struct.unpack(">HH", data[i + 5:i + 9])
                    return w, h
                i += 2 + seg_len
    except Exception:
        return None
    return None


def image_quality(url):
    """校验一张图是否够格显示。返回 dict(ok, score, width, height, reason)。"""
    if url in _IMG_Q_CACHE:
        return _IMG_Q_CACHE[url]
    result = {"ok": False, "score": 0, "width": 0, "height": 0, "reason": ""}
    try:
        if not url or image_url_bad(url):
            result["reason"] = "疑似logo/横幅/二维码等装饰图"
        else:
            data, total = _fetch_image_bytes(url)
            size = parse_image_size(data)
            file_bytes = total if total is not None else (
                len(data) if len(data) <= 262144 else None)
            if not size:
                result["reason"] = "尺寸解析不到（非常规图片）"
            else:
                w, h = size
                ratio = w / h if h else 0
                result.update(width=w, height=h)
                if w < MIN_IMG_W or h < MIN_IMG_H:
                    result["reason"] = f"尺寸太小 {w}x{h}"
                elif ratio > 2.5 or ratio < 0.5:
                    result["reason"] = f"比例太极端 {w}x{h}"
                elif file_bytes is not None and file_bytes < MIN_IMG_BYTES:
                    result["reason"] = f"文件太小 {file_bytes}B"
                else:
                    result["ok"] = True
                    # 分数：面积（封顶）+ 比例接近 16:10 加分
                    result["score"] = (min(w * h, 1600 * 1000) / 10000
                                       - abs(ratio - 1.6) * 40)
    except Exception as e:
        result["reason"] = f"抓取失败 {type(e).__name__}"
    _IMG_Q_CACHE[url] = result
    return result


def _https(url):
    return "https://" + url[7:] if url[:7].lower() == "http://" else url


def pick_best_image(candidates):
    """多候选里挑合格且最好的；没有合格的返回空（无图不显示丑图）。"""
    seen, best, best_score = set(), "", None
    checked = 0
    for url in candidates:
        if not url or url in seen or image_url_bad(url):
            continue
        seen.add(url)
        checked += 1
        if checked > 14:
            break
        q = image_quality(url)
        if q["ok"] and (best_score is None or q["score"] > best_score):
            best, best_score = _https(url), q["score"]
    return best


# 配色色卡：原文十六进制色值优先，其次文中提到的颜色名（近似色值）
COLOR_NAMES = {
    "米白": "#F3EDE2", "奶白": "#FAF6EE", "象牙白": "#FFFFF0", "暖白": "#FAF3E7",
    "冷白": "#F4F7FA", "奶油": "#FFF3D6", "白色": "#FFFFFF", "炭黑": "#2B2B2B",
    "黑色": "#1A1A1A", "深灰": "#5A5A5A", "浅灰": "#C9CDD2", "灰色": "#8A8F98",
    "银色": "#C0C6CE", "金色": "#C9A227", "酒红": "#7B2230", "砖红": "#B5503C",
    "玫红": "#D6336C", "红色": "#C0392B", "粉色": "#F2B8C6", "珊瑚": "#FF7F6B",
    "橙色": "#E67E22", "焦糖": "#B4713B", "杏色": "#F5CBA7", "鹅黄": "#F7DC6F",
    "黄色": "#F1C40F", "驼色": "#C19A6B", "卡其": "#B8A888", "棕色": "#7B4B2A",
    "咖色": "#6F4E37", "原木": "#C8A87C", "木色": "#B08968", "墨绿": "#1E5631",
    "军绿": "#556B2F", "橄榄绿": "#808000", "豆绿": "#9CAF88", "浅绿": "#A9DFBF",
    "绿色": "#2E7D52", "湖蓝": "#3E7CB1", "天蓝": "#7FB3D5", "雾蓝": "#8FA8C3",
    "浅蓝": "#AED6F1", "深蓝": "#1B3A5C", "藏青": "#232946", "蓝色": "#2E6FB7",
    "青色": "#2AA198", "紫色": "#7D5BA6",
    "薄荷绿": "#A9D6C5", "牛油果绿": "#8A9A5B", "抹茶绿": "#A3B18A", "苔藓绿": "#6B7F59",
    "樱花粉": "#FBDCE5", "雾粉": "#E7B7C8", "莲藕粉": "#E3BFC0", "蜜桃": "#FFCFB3",
    "玫瑰金": "#B76E79", "香槟金": "#D9BE8C", "香槟": "#EAD9B0", "奶茶": "#C9A689",
    "燕麦": "#DFCFB0", "摩卡": "#8A6D5A", "可可": "#6F4E37", "孔雀蓝": "#0F6F7A",
    "宝蓝": "#2456C8", "电光蓝": "#2D7FF9", "午夜蓝": "#1B2A6B", "深紫": "#4B2E5E",
    "葡萄紫": "#7B4B94", "勃艮第": "#722F37", "枫叶红": "#C0392B", "南瓜橙": "#D97A2B",
    "姜黄": "#D9A441", "芥末黄": "#D8B13A", "柠檬黄": "#F7E463", "天空蓝": "#87CEEB",
    "青花蓝": "#2C5F8A", "灰蓝": "#8FA3B8", "珍珠白": "#F8F5EE", "玄黑": "#111111",
}
_COLOR_RE = re.compile("|".join(sorted(COLOR_NAMES, key=len, reverse=True)))


def extract_palette(text):
    """提取配色色卡：先找十六进制色值，不足再补文中颜色名。最多 6 色。"""
    text = text or ""
    palette, seen = [], set()
    for m in re.finditer(r"#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b", text):
        hx = m.group(0).upper()
        if len(hx) == 4:
            hx = "#" + "".join(c * 2 for c in hx[1:])
        if hx in ("#FFFFFF", "#000000") or hx in seen:
            continue
        seen.add(hx)
        palette.append({"name": hx, "hex": hx})
        if len(palette) >= 6:
            return palette
    for m in re.finditer(r"rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})",
                         text, re.I):
        rgb = [int(v) for v in m.groups()]
        if any(v > 255 for v in rgb):
            continue
        hx = "#%02X%02X%02X" % tuple(rgb)
        if hx in ("#FFFFFF", "#000000") or hx in seen:
            continue
        seen.add(hx)
        palette.append({"name": hx, "hex": hx})
        if len(palette) >= 6:
            return palette
    for m in _COLOR_RE.finditer(text):
        name = m.group(0)
        hx = COLOR_NAMES[name]
        if hx in seen:
            continue
        seen.add(hx)
        palette.append({"name": name, "hex": hx})
        if len(palette) >= 6:
            break
    return palette



_SECRET_RE = re.compile(
    r"(AKID[0-9A-Za-z]{16,}|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9_\-]{20,}|"
    r"ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})")


def redact_secrets(text):
    """原文里疑似密钥的字符串脱敏，避免把别人的 key 转载出去/被推送拦截。"""
    return _SECRET_RE.sub("[疑似密钥已脱敏]", text or "")


def clean_text(s):
    s = html.unescape(s or "")
    s = re.sub(r"<[^>]+>", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def chinese_ratio(s):
    if not s:
        return 0.0
    han = len(re.findall(r"[一-鿿]", s))
    letters = len(re.findall(r"[A-Za-z一-鿿]", s))
    return han / letters if letters else 0.0


def parse_rss(query):
    """公开资讯检索 RSS：发现中文来源，返回候选条目列表。"""
    url = ("https://www.bing.com/news/search?q=" + urllib.parse.quote(query)
           + "&format=rss&setlang=zh-CN")
    xml = http_get(url)
    root = ET.fromstring(xml.encode("utf-8"))
    ns = {"News": "https://www.bing.com/news/search"}
    items = []
    for it in root.findall(".//item"):
        link = it.findtext("link") or ""
        m = re.search(r"[?&]url=([^&]+)", link)
        real_url = urllib.parse.unquote(m.group(1)) if m else link
        source = it.findtext("News:Source", default="", namespaces=ns) or ""
        image = it.findtext("News:Image", default="", namespaces=ns) or ""
        if not image:
            for tag in ("{http://search.yahoo.com/mrss/}content",
                        "{http://search.yahoo.com/mrss/}thumbnail",
                        "enclosure"):
                el = it.find(tag)
                if el is not None and el.get("url"):
                    image = el.get("url")
                    break
        if image.startswith("http://"):
            image = "https://" + image[7:]
        pub = None
        raw_date = it.findtext("pubDate") or ""
        try:
            pub = parsedate_to_datetime(raw_date).astimezone(TZ)
        except Exception:
            pub = None
        items.append({
            "title": clean_text(it.findtext("title")),
            "desc": clean_text(it.findtext("description")),
            "url": real_url,
            "source": clean_text(source),
            "image": image,
            "published": pub,
        })
    return items


def _abs_image(src, base_url):
    src = html.unescape((src or "").strip())
    if not src or src.startswith("data:"):
        return ""
    if src.startswith("//"):
        src = "https:" + src
    src = urllib.parse.urljoin(base_url, src)
    if not src.startswith("http"):
        return ""
    leaf = src.rsplit("/", 1)[-1].lower()
    if image_url_bad(src) or "blank." in leaf or leaf.startswith("loading."):
        return ""
    return src


def _pick_srcset(srcset):
    """从 srcset 里挑宽度描述符最大的那张（没有 w 描述符时取第一张）。"""
    best, best_w = "", -1
    for part in (srcset or "").split(","):
        bits = part.strip().split()
        if not bits:
            continue
        w = 0
        if len(bits) > 1 and bits[1].endswith("w"):
            try:
                w = int(bits[1][:-1])
            except ValueError:
                w = 0
        if w > best_w:
            best, best_w = bits[0], w
    return best


def _jsonld_data(page):
    """从 JSON-LD 里取 (articleBody 列表, 图片 URL 列表, description 列表, 日期列表)。"""
    bodies, images, descs, dates = [], [], [], []

    def collect_images(img):
        if isinstance(img, str):
            images.append(img)
        elif isinstance(img, dict):
            for k in ("url", "contentUrl"):
                if isinstance(img.get(k), str):
                    images.append(img[k])
        elif isinstance(img, list):
            for x in img:
                collect_images(x)

    def walk(obj):
        if isinstance(obj, dict):
            body = obj.get("articleBody")
            if isinstance(body, str) and body.strip():
                bodies.append(body)
            desc = obj.get("description")
            if isinstance(desc, str) and desc.strip():
                descs.append(desc)
            for dk in ("datePublished", "dateCreated"):
                dv = obj.get(dk)
                if isinstance(dv, str) and dv.strip():
                    dates.append(dv.strip())
            if "image" in obj:
                collect_images(obj["image"])
            for v in obj.values():
                walk(v)
        elif isinstance(obj, list):
            for v in obj:
                walk(v)

    for m in re.finditer(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
                         page, re.S | re.I):
        try:
            walk(json.loads(m.group(1).strip()))
        except Exception:
            continue
    return bodies, images, descs, dates


def _page_meta_description(page):
    """页面自身的 description/og:description（仅作参考，不作正文兜底）。"""
    patterns = [
        r'(?:name|property)=["\'](?:description|og:description)["\'][^>]*content=(["\'])(.*?)\1',
        r'content=(["\'])(.*?)\1[^>]*?(?:name|property)=["\'](?:description|og:description)["\']',
    ]
    for pat in patterns:
        m = re.search(pat, page, re.S | re.I)
        if m:
            return clean_text(m.group(2))
    return ""


def extract_page_images(page, base_url):
    """收集图片候选：og/twitter/image_src 在前，正文图在后。"""
    candidates = []
    patterns = [
        r'property=["\']og:image(?::url)?["\'][^>]*content=["\']([^"\']+)',
        r'content=["\']([^"\']+)["\'][^>]*property=["\']og:image(?::url)?["\']',
        r'name=["\']twitter:image(?::src)?["\'][^>]*content=["\']([^"\']+)',
        r'content=["\']([^"\']+)["\'][^>]*name=["\']twitter:image(?::src)?["\']',
        r'rel=["\']image_src["\'][^>]*href=["\']([^"\']+)',
        r'itemprop=["\']image["\'][^>]*content=["\']([^"\']+)',
    ]
    for pat in patterns:
        for m in re.finditer(pat, page, re.I):
            img = _abs_image(m.group(1), base_url)
            if img and img not in candidates:
                candidates.append(img)
    for _img_url in _jsonld_data(page)[1]:
        img = _abs_image(_img_url, base_url)
        if img and img not in candidates:
            candidates.append(img)
    img_entries = []  # (优先级, 图片)：带 srcset 或宽度属性够大的优先验
    for tag in re.findall(r"<img\b[^>]*>", page, re.I):
        srcset_m = (re.search(r'\bdata-srcset=["\']([^"\']+)', tag, re.I)
                    or re.search(r'\bsrcset=["\']([^"\']+)', tag, re.I))
        src_m = (re.search(r'\bdata-(?:src|original|lazy-src)=["\']([^"\']+)', tag, re.I)
                 or re.search(r'\bsrc=["\']([^"\']+)', tag, re.I))
        raw_src = _pick_srcset(srcset_m.group(1)) if srcset_m else ""
        if not raw_src and src_m:
            raw_src = src_m.group(1)
        if not raw_src:
            continue
        w = re.search(r'\bwidth=["\']?(\d+)', tag, re.I)
        h = re.search(r'\bheight=["\']?(\d+)', tag, re.I)
        if w and h and int(w.group(1)) < 300 and int(h.group(1)) < 300:
            continue
        img = _abs_image(raw_src, base_url)
        if not img or img in candidates:
            continue
        if any(e[1] == img for e in img_entries):
            continue
        pri = 0 if srcset_m or (w and int(w.group(1)) >= 600) else 1
        img_entries.append((pri, img))
    for _pri, img in sorted(img_entries, key=lambda x: x[0]):
        if img not in candidates:
            candidates.append(img)
        if len(candidates) >= 16:
            break
    return candidates

def extract_page_image(page, base_url):
    """候选图过质量过滤后挑最好的；没有合格图返回空。"""
    return pick_best_image(extract_page_images(page, base_url))


def _norm_date_str(s):
    """把 '2026-12-20T13:00:00+08:00' / '2026/12/20' 之类归一成 YYYY-MM-DD，解析不出返回空。"""
    m = re.search(r"(\d{4})[-/](\d{1,2})[-/](\d{1,2})", s or "")
    if not m:
        return ""
    try:
        d = dt.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    except ValueError:
        return ""
    return d.isoformat() if d.year >= 2000 else ""


def _page_published_date(page, jsonld_dates):
    """原文页发布日期：JSON-LD datePublished 优先，其次 meta 发布时间，再次 <time datetime>。"""
    for s in jsonld_dates:
        d = _norm_date_str(s)
        if d:
            return d
    patterns = [
        r'(?:name|property)=["\'](?:article:published_time|pubdate|publishdate|datePublished)["\'][^>]*content=(["\'])(.*?)\1',
        r'content=(["\'])(.*?)\1[^>]*?(?:name|property)=["\'](?:article:published_time|pubdate|publishdate|datePublished)["\']',
    ]
    for pat in patterns:
        m = re.search(pat, page, re.S | re.I)
        if m:
            d = _norm_date_str(m.group(2))
            if d:
                return d
    m = re.search(r'<time[^>]*datetime=["\']([^"\']+)', page, re.I)
    return _norm_date_str(m.group(1)) if m else ""


def _clean_block(text):
    """把带标签/换行的正文整理成段落文本（保留分段，不压成一行）。"""
    text = re.sub(r"<(br|/p|/div|/li|/h[1-6])[^>]*>", "\n", text or "", flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    parts = []
    for chunk in re.split(r"\n\s*\n|\n", html.unescape(text)):
        t = re.sub(r"\s+", " ", chunk).strip()
        if len(t) >= 28:
            parts.append(t)
    return "\n\n".join(parts)


def extract_article(url):
    """抓出版社原文页，提取正文、图片与页面描述。

    返回 (正文, 图片, 页面描述, 发布日期)。正文主路径是 <p> 段落；不足时依次试
    JSON-LD articleBody、article/div 的文本行。页面描述只是参考，不再作
    正文兜底；发布日期取 JSON-LD/meta，取不到返回空字符串。
    正文提取不到时正文为空字符串，上层重试后仍失败就换源。
    """
    try:
        page = http_get(url, timeout=10)
    except Exception:
        return "", "", "", ""
    jsonld_bodies, _jsonld_imgs, jsonld_descs, jsonld_dates = _jsonld_data(page)
    page_desc = _page_meta_description(page) or (jsonld_descs[0] if jsonld_descs else "")
    page_date = _page_published_date(page, jsonld_dates)
    og = extract_page_image(page, url)
    stripped = re.sub(r"<(script|style|noscript)[^>]*>.*?</\1>", " ", page,
                      flags=re.S | re.I)
    paras, seen, seen_head = [], set(), set()

    def keep_paras(candidates):
        for t in candidates:
            if len(t) < 28 or t in seen:
                continue
            # 短句命中 boilerplate 多半是页脚/导航；长段里出现「广告」等词
            # 可能只是正文用词，保留，避免整段误杀。
            if len(t) < 120 and any(b in t for b in BOILERPLATE):
                continue
            if chinese_ratio(t) < 0.35:
                continue
            head = re.sub(r"\W+", "", t)[:50]
            if head in seen_head:
                continue
            seen.add(t)
            seen_head.add(head)
            paras.append(t)

    keep_paras(clean_text(pp) for pp in re.findall(r"<p[^>]*>(.*?)</p>", stripped, re.S | re.I))
    text = "\n\n".join(paras)
    if len(text) < 180 and jsonld_bodies:
        body = _clean_block(max(jsonld_bodies, key=len))
        if len(body) > len(text) and chinese_ratio(body) >= 0.35:
            text = body
            paras = text.split("\n\n")
            seen = set(paras)
            seen_head = {re.sub(r"\W+", "", pp)[:50] for pp in paras}
    if len(text) < 180:
        raw = re.sub(r"<(br|/p|/div|/li|/h[1-6]|/section|/article|/tr)[^>]*>", "\n",
                     stripped, flags=re.I)
        raw = re.sub(r"<[^>]+>", " ", raw)
        keep_paras(re.sub(r"\s+", " ", line).strip()
                   for line in html.unescape(raw).splitlines())
        text = "\n\n".join(paras)
    return text, og, page_desc, page_date


def age_days(c, today):
    """候选距今天数；日期未知返回 None。"""
    pub = c.get("published") if isinstance(c, dict) else None
    return (today - pub.date()).days if pub else None


def score_candidate(c, keywords, today, is_color=False):
    title, desc = c["title"], c["desc"]
    score = 0
    for kw in keywords:
        if kw.lower() in title.lower():
            score += 12
        if kw.lower() in desc.lower():
            score += 4
    if c["published"]:
        age = (today - c["published"].date()).days
        if age < 0:
            score -= 30  # 未来日期不可信
        elif age <= 3:
            score += 50
        elif age <= 14:
            score += 35
        elif age <= FRESH_MAX_AGE_DAYS:
            score += 20
        else:
            score -= 60
    score += min(len(desc) // 60, 8)
    if is_color:
        # 配色选源加分：标题/摘要里真有色值或颜色名的候选优先抓，
        # 避免入库后才发现全文提不出颜色（曾出现 24 张配色卡 12 张零色）。
        n_colors = len(extract_palette(title + " " + desc))
        score += 18 if n_colors >= 3 else (12 if n_colors == 2 else (6 if n_colors == 1 else 0))
    host = urllib.parse.urlparse(c["url"]).netloc
    if "msn." in host:
        score -= 6  # 转载聚合，正文提取成功率低，降权但不禁用
    return score


def make_summary(text, limit=150):
    text = re.sub(r"\s+", " ", text or "").strip()
    if len(text) <= limit:
        return text
    cut = text[:limit]
    for sep in ("。", "！", "？", "；"):
        idx = cut.rfind(sep)
        if idx > 60:
            return cut[:idx + 1]
    return cut.rstrip("，、；：") + "…"


def crawl_subcategory(queries, keywords, today, used_urls, used_titles, log, target=TARGET, is_color=False, exclude_title_words=()):
    """单子分类：最多换源 3 轮，凑满 TARGET 条真实条目。

    新鲜度硬门槛（近一个月）：RSS 日期已知且超期/未来的一律跳过，
    连原文页都不抓；RSS 无日期时抓原文页读日期复检；复检后仍未知、
    未来或超 30 天的候选不收。3 轮试完仍不足如实返回已收条目由上层
    标注来源不足，绝不拿旧文补位。
    """
    accepted = []
    rounds_used = 0
    def try_accept(c):
        """抓原文页并尝试入库；正文或日期不合格返回 False（换源）。

        正文只认原文页提取结果：空、不足 60 字、反爬拦截页或页脚废话
        时先重试一次，仍不合格就丢弃换源，绝不拿 RSS 摘要当正文。
        原文页本身 60-179 字的短正文如实标 excerptOnly；长文存提取到
        的全文，不再截断。日期按近一个月硬门槛复检，见函数外文档。
        """
        best, og_image, page_date = None, "", ""
        for attempt in range(2):
            result = extract_article(c["url"])
            if not page_date and result[3]:
                page_date = result[3]
            if best is None or len(result[0]) > len(best[0]):
                best, og_image = result, result[1]
            if len(result[0]) >= 60 and not is_block_page(result[0]):
                break
            if attempt == 0:
                time.sleep(0.5)
        original = best[0] if best else ""
        if len(original) < 60 or is_block_page(original):
            return False
        excerpt_only = len(original) < 180
        pub = c["published"]
        pub_date = pub.date() if pub else None
        if pub_date is None and page_date:
            try:
                cand_d = dt.date.fromisoformat(page_date)
            except ValueError:
                cand_d = None
            if cand_d is not None and cand_d <= today:
                pub_date = cand_d
        if not fresh_window_ok(pub_date, today):
            return False
        age = (today - pub_date).days
        accepted.append({
            "id": hashlib.md5(c["url"].encode()).hexdigest()[:12],
            "title": redact_secrets(c["title"]),
            "summary": redact_secrets(make_summary(c["desc"] or original)),
            "original": redact_secrets(original),
            "excerptOnly": excerpt_only,
            "truncated": False,
            "sourceName": c["source"] or next(
                (v for k, v in SOURCE_NAMES.items()
                 if urllib.parse.urlparse(c["url"]).netloc.endswith(k)),
                urllib.parse.urlparse(c["url"]).netloc),
            "sourceUrl": c["url"],
            "imageUrl": og_image or pick_best_image([c["image"]]),
            "publishedAt": pub_date.isoformat(),
            "dateKnown": True,
            "ageDays": age,
            "stale": age > FRESH_MAX_AGE_DAYS,
        })
        used_urls.add(c["url"])
        used_titles.add(c["_norm_title"])
        return True

    for rnd in range(MAX_ROUNDS):
        if len(accepted) >= target:
            break
        rounds_used = rnd + 1
        query = queries[min(rnd, len(queries) - 1)]
        try:
            candidates = parse_rss(query)
        except Exception as e:
            log["failed_sources"].append({"query": query, "error": repr(e)[:160]})
            continue
        # 过滤：中文、相关性、黑名单、去重
        pool = []
        for c in candidates:
            host = urllib.parse.urlparse(c["url"]).netloc
            if not c["title"] or not c["url"].startswith("http"):
                continue
            if len(c["title"]) < 8 or len(re.findall(r"[一-鿿]", c["title"])) < 4:
                continue  # 纯日期/无意义标题丢弃换源
            if any(d in host for d in DOMAIN_DENY):
                continue
            if exclude_title_words and any(
                    w.lower() in c["title"].lower() for w in exclude_title_words):
                continue  # 标题排除词（荐股喊单/营销软文）直接换源，不抓原文页
            if chinese_ratio(c["title"] + c["desc"]) < 0.35:
                continue  # 外文无法可靠翻译，不入库，换中文源
            if c["url"] in used_urls:
                continue
            norm_title = re.sub(r"\W+", "", c["title"])[:40]
            if norm_title in used_titles:
                continue
            title_hits = sum(1 for kw in keywords
                             if kw.lower() in c["title"].lower())
            desc_hits = sum(1 for kw in keywords
                            if kw.lower() in c["desc"].lower())
            if title_hits == 0 and desc_hits < 2:
                continue  # 相关性不够，丢掉换源，不硬塞
            c["_score"] = score_candidate(c, keywords, today, is_color=is_color)
            c["_norm_title"] = norm_title
            pool.append(c)
        pool.sort(key=lambda c: -c["_score"])
        # 逐条抓原文页凑满为止：RSS 日期已知且超期/未来直接跳过（不抓不补），
        # RSS 无日期才抓原文页复检日期，见 try_accept。绝不延后旧文补位。
        for c in pool:
            if len(accepted) >= target:
                break
            if c["url"] in used_urls or c["_norm_title"] in used_titles:
                continue
            age = age_days(c, today)
            if age is not None and (age < 0 or age > FRESH_MAX_AGE_DAYS):
                continue
            try_accept(c)
        time.sleep(0.3)
    return accepted, rounds_used


# ---------------------------------------------------------------- 归档与本周整理
def normalize_stored_item(it, today):
    """存量条目字段对齐：旧「节选」标签里混着长文截断的拆开标，补齐
    truncated/ageDays/stale，http 图片升级 https。就地修改并返回该条。"""
    orig = it.get("original", "") or ""
    if it.get("excerptOnly") and len(orig) >= 3000:
        # 存量迁移：旧逻辑把超 3000 字的长文截断后也标成节选（原文长 3001）；
        # 新条目已存全文、不会再产生这类标记，此处仅拆存量旧标签。
        it["truncated"] = True
        it["excerptOnly"] = False
    elif "truncated" not in it:
        it["truncated"] = False
    pub = (it.get("publishedAt") or "").strip()
    if pub and it.get("dateKnown", True) is not False:
        try:
            d = dt.date.fromisoformat(pub[:10])
            age = (today - d).days
            it["publishedAt"] = d.isoformat()
            it["dateKnown"] = True
            it["ageDays"] = age
            it["stale"] = age > FRESH_MAX_AGE_DAYS
        except Exception:
            it["publishedAt"], it["dateKnown"] = "", False
            it["ageDays"], it["stale"] = None, False
    else:
        it["publishedAt"], it["dateKnown"] = "", False
        it["ageDays"], it["stale"] = None, False
    if it.get("imageUrl"):
        # 签名图带密钥 ID，撤图不入库（会触发仓库密钥扫描、过期也打不开）。
        it["imageUrl"] = ("" if image_url_has_credential(it["imageUrl"])
                          else _https(it["imageUrl"]))
    return it


def light_item(sec_id, sec_name, cat_name, sub_name, it):
    """归档轻量条目：不存全文，避免仓库膨胀。"""
    return {
        "id": it["id"], "title": it["title"], "summary": it["summary"],
        "sourceName": it["sourceName"], "sourceUrl": it["sourceUrl"],
        "imageUrl": it.get("imageUrl", ""), "palette": it.get("palette", []),
        "publishedAt": it["publishedAt"],
        "dateKnown": it.get("dateKnown", False),
        "excerptOnly": it.get("excerptOnly", False),
        "truncated": it.get("truncated", False),
        "ageDays": it.get("ageDays"), "stale": it.get("stale", False),
        "sectionId": sec_id, "section": sec_name,
        "category": cat_name, "subcategory": sub_name,
    }


def payload_light_items(payload):
    out = []
    for sec in payload.get("sections", []):
        for cat in sec.get("categories", []):
            for sub in cat.get("subcategories", []):
                for it in sub.get("items", []):
                    out.append(light_item(sec["id"], sec["name"],
                                          cat["name"], sub["name"], it))
    return out


def archive_used_sets(archive, exclude_date=""):
    """最近归档的 URL/标题集合：跨日去重种子，避免同一篇今天明天各占一格。
    exclude_date 给 --force 重跑当天时用，跳过当天归档条目。"""
    urls, titles = set(), set()
    for entry in archive or []:
        if exclude_date and entry.get("date") == exclude_date:
            continue
        for it in entry.get("items", []):
            if it.get("sourceUrl"):
                urls.add(it["sourceUrl"])
            if it.get("title"):
                titles.add(re.sub(r"\W+", "", it["title"])[:40])
    return urls, titles


def load_archive(existing):
    """优先独立 archive.json，其次 daily.json 内嵌归档（Actions 只提交后者）。"""
    try:
        with open(ARCHIVE_PATH, encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, list) and data:
            return data
    except Exception:
        pass
    if existing and isinstance(existing.get("archive"), list):
        return existing["archive"]
    return []


def update_archive(existing, payload):
    """把今日条目并入最近7天归档，超期自动清。返回归档列表。"""
    today = dt.date.fromisoformat(payload["date"])
    by_date = {}
    for entry in load_archive(existing):
        try:
            d = dt.date.fromisoformat(entry["date"])
        except Exception:
            continue
        if today - dt.timedelta(days=ARCHIVE_DAYS - 1) <= d <= today:
            # 归档按抓取日留 7 天，但条目须仍在近一个月发表窗口内，
            # 超期/未知日期的存量旧文并入新归档时清掉，不进本周整理。
            kept = [it for it in entry.get("items", [])
                    if stored_item_fresh(it, today)]
            by_date[entry["date"]] = {**entry, "items": kept}
    by_date[payload["date"]] = {
        "date": payload["date"],
        "items": [it for it in payload_light_items(payload)
                  if stored_item_fresh(it, today)],
    }
    return [by_date[d] for d in sorted(by_date)]


def weekly_score(it, today):
    """本周整理选条打分：新鲜度 > 有图 > 原文完整 > 总结充实。"""
    score = 0
    try:
        age = (today - dt.date.fromisoformat(it["publishedAt"])).days
    except Exception:
        age = 999
    if not it.get("dateKnown"):
        score -= 10
    elif age <= 3:
        score += 50
    elif age <= 7:
        score += 35
    elif age <= 14:
        score += 20
    elif age <= FRESH_MAX_AGE_DAYS:
        score += 8
    else:
        score -= 40
    if it.get("imageUrl"):
        score += 15
    if not it.get("excerptOnly"):
        score += 10
    if it.get("category") == "配色" and len(it.get("palette") or []) >= 3:
        score += 8  # 本周整理优先选色卡完整的配色条目
    score += min(len(it.get("summary", "")) // 30, 5)
    return score


def build_weekly(archive, payload, now):
    """基于最近7天归档生成本周整理：每子分类最多1条，每大类设上限，去重。"""
    today = dt.date.fromisoformat(payload["date"])
    dates = [e["date"] for e in archive]
    # 同 URL 多天出现只留最新一天的
    seen, pool = set(), []
    for entry in sorted(archive, key=lambda e: e["date"], reverse=True):
        for it in entry["items"]:
            # 本周整理按发表日期过滤：未知/未来/超近一个月窗口的不选，
            # 不再靠归档抓取日把旧文躺进本周。
            if not stored_item_fresh(it, today):
                continue
            if it["sourceUrl"] in seen:
                continue
            seen.add(it["sourceUrl"])
            pool.append({**it, "archivedDate": entry["date"],
                         "_score": weekly_score(it, today)})
    pool.sort(key=lambda x: -x["_score"])
    caps = {"时尚": 4, "AI": 3, "健康": 3, "综合": 3}  # 每大类上限
    picked, used_sub, cat_count = [], set(), {}
    for it in pool:
        sub_key = (it["section"], it["category"], it["subcategory"])
        cat_key = (it["section"], it["category"])
        if sub_key in used_sub:
            continue
        if cat_count.get(cat_key, 0) >= caps.get(it["section"], 3):
            continue
        used_sub.add(sub_key)
        cat_count[cat_key] = cat_count.get(cat_key, 0) + 1
        picked.append(it)
    sections = []
    by_section = {}
    for sec_id, sec_name, cats in TAXONOMY:
        cats_out = []
        for cat_name, _subs in cats:
            items = [{k: v for k, v in it.items() if not k.startswith("_")}
                     for it in picked
                     if it["section"] == sec_name and it["category"] == cat_name]
            items.sort(key=lambda x: x["publishedAt"], reverse=True)
            if items:
                cats_out.append({"name": cat_name, "items": items})
                by_section[sec_name] = by_section.get(sec_name, 0) + len(items)
        if cats_out:
            sections.append({"id": sec_id, "name": sec_name,
                             "categories": cats_out})
    return {
        "generatedAt": now.strftime("%Y-%m-%d %H:%M:%S"),
        "timezone": "Asia/Shanghai",
        "range": {
            "from": dates[0] if dates else payload["date"],
            "to": dates[-1] if dates else payload["date"],
            "days": len(dates),
            "accumulating": len(dates) < ARCHIVE_DAYS,
        },
        "totals": {"items": len(picked), "bySection": by_section},
        "sections": sections,
    }


def attach_archive_weekly(existing, payload, now):
    """生成归档+本周整理：内嵌进 payload 并写独立文件。"""
    archive = update_archive(existing, payload)
    weekly = build_weekly(archive, payload, now)
    payload["archive"] = archive
    payload["weekly"] = weekly
    for path, data in ((ARCHIVE_PATH, archive), (WEEKLY_PATH, weekly)):
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=1)
    return weekly


def backfill_images(existing, now):
    """存量复检：字段对齐（节选/截断分标、日期与新鲜度、http 升 https），
    已有图按新质量规则验，不合格的换原文页合格图，换不到就撤图；
    无图条目尝试补合格图。只处理图片与字段，不重抓正文。"""
    entries = []  # (大类, 条目)
    for sec in existing.get("sections", []):
        for cat in sec.get("categories", []):
            for sub in cat.get("subcategories", []):
                for it in sub.get("items", []):
                    entries.append((cat["name"], it))
    before = sum(1 for _c, it in entries if it.get("imageUrl"))
    print(f"存量复检：共 {len(entries)} 条，其中有图 {before} 条…")

    def process(entry):
        cat_name, it = entry
        normalize_stored_item(it, now.date())
        if cat_name == "配色":
            it["palette"] = extract_palette(
                it["title"] + it["summary"] + it.get("original", ""))
        old = it.get("imageUrl", "")
        if old and image_quality(old)["ok"]:
            return "kept"
        _text, img, _desc, _pdate = extract_article(it["sourceUrl"])
        if img and img != old:
            it["imageUrl"] = img
            return "replaced" if old else "filled"
        if old:
            it["imageUrl"] = ""
            return "removed"
        return "still_none"

    counts = {"kept": 0, "replaced": 0, "removed": 0,
              "filled": 0, "still_none": 0}
    with cf.ThreadPoolExecutor(max_workers=6) as ex:
        for r in ex.map(process, entries):
            counts[r] += 1
    after = sum(1 for _c, it in entries if it.get("imageUrl"))
    palette_cards = sum(1 for c, it in entries
                        if c == "配色" and len(it.get("palette", [])) >= 3)
    weekly = attach_archive_weekly(existing, existing, now)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(existing, f, ensure_ascii=False, indent=1)
    print(f"复检完成：保留 {counts['kept']}，换图 {counts['replaced']}，"
          f"撤图 {counts['removed']}，新补 {counts['filled']}，"
          f"仍无图 {counts['still_none']}；有图 {before} -> {after}/{len(entries)}；"
          f"配色色卡 {palette_cards} 条；"
          f"本周整理 {weekly['totals']['items']} 条。")
    return 0


def load_existing():
    try:
        with open(OUT_PATH, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true", help="强制重跑今天全部子分类")
    ap.add_argument("--only", default="", help="只跑指定大类，逗号分隔（调试）")
    ap.add_argument("--backfill-images", action="store_true",
                    help="存量图片质量复检+补图，并生成归档/本周整理")
    args = ap.parse_args()

    now = dt.datetime.now(TZ)
    today = now.date()
    existing = load_existing()
    if args.backfill_images:
        if not existing or existing.get("date") != today.isoformat():
            print("今日数据不存在，先正常跑一遍爬虫。")
            return 1
        return backfill_images(existing, now)
    only = {s.strip() for s in args.only.split(",") if s.strip()}

    # 当天已完成不重复抓；未完成只补不足子分类
    keep = {}  # (区,大类,子分类) -> 已满条目
    partial = {}  # (区,大类,子分类) -> 不足但已有的条目，只补缺口
    if existing and existing.get("date") == today.isoformat() and not args.force and not only:
        short = existing.get("log", {}).get("shortList", [])
        if not short:
            weekly = attach_archive_weekly(existing, existing, now)
            with open(OUT_PATH, "w", encoding="utf-8") as f:
                json.dump(existing, f, ensure_ascii=False, indent=1)
            print(f"{today} 已完成（{existing.get('totals', {}).get('items', '?')} 条），"
                  f"跳过不重复抓；本周整理 {weekly['totals']['items']} 条已更新。")
            return 0
        def _today_usable(it):
            # 当天续跑只沿用仍合规的条目：窗口内、日期可核实、正文是原文页
            # 提取结果（旧逻辑拿摘要冒充的节选、超期与未知日期的一律重抓）。
            normalize_stored_item(it, today)
            if not stored_item_fresh(it, today):
                return False
            orig = (it.get("original") or "").strip()
            if len(orig) < 60 or is_block_page(orig):
                return False
            return not (it.get("excerptOnly")
                        and orig == (it.get("summary") or "").strip())

        for sec in existing.get("sections", []):
            for cat in sec.get("categories", []):
                for sub in cat.get("subcategories", []):
                    usable = [it for it in sub.get("items", []) if _today_usable(it)]
                    if len(usable) >= TARGET:
                        keep[(sec["name"], cat["name"], sub["name"])] = usable[:TARGET]
                    elif usable:
                        partial[(sec["name"], cat["name"], sub["name"])] = usable
        print(f"{today} 未完成，只补 {len(short)} 个不足子分类。")

    used_urls, used_titles = set(), set()
    for items in list(keep.values()) + list(partial.values()):
        for it in items:
            used_urls.add(it["sourceUrl"])
            used_titles.add(re.sub(r"\W+", "", it["title"])[:40])
    # 跨日去重：最近 7 天归档里的文章不再重复占格（当天已保留条目上面已种子化）；
    # --force 重跑当天时跳过当天归档，保证真重抓。
    arch_urls, arch_titles = archive_used_sets(
        load_archive(existing),
        exclude_date=today.isoformat() if args.force else "")
    used_urls |= arch_urls
    used_titles |= arch_titles

    log = {"failed_sources": [], "shortList": [], "rounds": {}}
    sections_out = []
    total_items = 0
    total_subs = 0
    full_subs = 0

    # 先把所有待跑子分类列出来，并发抓（每子分类内部仍按轮换源）
    jobs = []
    for sec_id, sec_name, cats in TAXONOMY:
        for cat_name, subs in cats:
            if only and cat_name not in only:
                continue
            for _sub in subs:
                sub_name, queries, keywords = _sub[:3]
                excl = _sub[3] if len(_sub) > 3 else ()
                if (sec_name, cat_name, sub_name) in keep:
                    continue
                need = TARGET - len(partial.get((sec_name, cat_name, sub_name), []))
                jobs.append((sec_name, cat_name, sub_name, queries, keywords, need, excl))

    results = {}

    def run_job(job):
        sec_name, cat_name, sub_name, queries, keywords, need = job[:6]
        excl = job[6] if len(job) > 6 else ()
        # 并发下 used 集合只做尽力去重，落库前再全局去重一遍
        items, rounds = crawl_subcategory(
            queries, keywords, today, set(used_urls), set(used_titles), log,
            target=need, is_color=(cat_name == "配色"), exclude_title_words=excl)
        return (sec_name, cat_name, sub_name), items, rounds

    with cf.ThreadPoolExecutor(max_workers=6) as ex:
        for key, items, rounds in ex.map(run_job, jobs):
            results[key] = (items, rounds)
            print(f"  {key[0]}/{key[1]}/{key[2]}: {len(items)} 条（换源 {rounds} 轮）")

    # 全局去重：同 URL/同标题只留第一处，后面子分类因此变少则如实标注不足
    seen_urls, seen_titles = set(), set()
    for sec_id, sec_name, cats in TAXONOMY:
        cats_out = []
        for cat_name, subs in cats:
            subs_out = []
            for _sub in subs:
                sub_name, queries, keywords = _sub[:3]
                total_subs += 1
                key = (sec_name, cat_name, sub_name)
                if key in keep:
                    items, rounds = keep[key], 0
                elif only and cat_name not in only:
                    items, rounds = [], 0
                else:
                    got, rounds = results.get(key, ([], 0))
                    items = partial.get(key, []) + got
                deduped = []
                for it in items:
                    nt = re.sub(r"\W+", "", it["title"])[:40]
                    if it["sourceUrl"] in seen_urls or nt in seen_titles:
                        continue
                    seen_urls.add(it["sourceUrl"])
                    seen_titles.add(nt)
                    deduped.append(it)
                items = deduped[:TARGET]
                # 落库前最后一道硬门槛：任何路径进来的条目（续跑沿用/新抓）
                # 日期未知、未来或超近一个月的一律不写进今日 sections。
                items = [it for it in items
                         if stored_item_fresh(normalize_stored_item(it, today), today)]
                if cat_name == "配色":
                    for it in items:
                        it["palette"] = extract_palette(
                            it["title"] + it["summary"] + it.get("original", ""))
                short = len(items) < TARGET
                if short:
                    log["shortList"].append({
                        "section": sec_name, "category": cat_name,
                        "subcategory": sub_name, "count": len(items),
                        "note": f"来源不足（换源试了 {rounds} 轮）",
                    })
                else:
                    full_subs += 1
                log["rounds"][f"{sec_name}/{cat_name}/{sub_name}"] = rounds
                total_items += len(items)
                subs_out.append({
                    "name": sub_name,
                    "target": TARGET,
                    "count": len(items),
                    "short": short,
                    "note": f"来源不足（换源试了 {rounds} 轮）" if short else "",
                    "items": items,
                })
            cats_out.append({"name": cat_name, "subcategories": subs_out})
        sections_out.append({"id": sec_id, "name": sec_name, "categories": cats_out})

    section_totals = {}
    for sec in sections_out:
        section_totals[sec["name"]] = sum(
            sub["count"] for cat in sec["categories"] for sub in cat["subcategories"])

    payload = {
        "date": today.isoformat(),
        "generatedAt": now.strftime("%Y-%m-%d %H:%M:%S"),
        "timezone": "Asia/Shanghai",
        "totals": {
            "items": total_items,
            "subcategories": total_subs,
            "fullSubcategories": full_subs,
            "shortSubcategories": total_subs - full_subs,
            "bySection": section_totals,
        },
        "sections": sections_out,
        "log": log,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    weekly = attach_archive_weekly(existing, payload, now)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=1)
    print(f"本周整理：{weekly['totals']['items']} 条"
          f"（{weekly['range']['from']} ~ {weekly['range']['to']}，"
          f"归档 {weekly['range']['days']} 天）。")
    print(f"\n完成：{today} 共 {total_items} 条，子分类 {full_subs}/{total_subs} 满 {TARGET} 条，"
          f"不足 {total_subs - full_subs} 个。各区：{section_totals}")
    if log["shortList"]:
        print("不足清单：")
        for s in log["shortList"]:
            print(f"  {s['section']}/{s['category']}/{s['subcategory']}: {s['count']} 条")
    print(f"已写入 {OUT_PATH}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
