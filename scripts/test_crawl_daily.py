#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""crawl_daily.py 的离线单元测试（标准库 unittest，不联网）。
运行：python3 scripts/test_crawl_daily.py
"""
import datetime as dt
import importlib.util
import pathlib
import struct
import unittest
from unittest import mock

_spec = importlib.util.spec_from_file_location(
    "crawl_daily", pathlib.Path(__file__).with_name("crawl_daily.py"))
mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mod)

TODAY = dt.date(2026, 12, 24)
LONG_TEXT = "这是一段足够长的原文正文内容，用于测试爬虫入库逻辑是否正常工作。" * 5


def candidate(title, url, published):
    return {"title": title, "desc": "油画创作技法与展览讨论内容详实可读。",
            "url": url, "source": "测试源", "image": "", "published": published}


def aware(y, m, d):
    return dt.datetime(y, m, d, tzinfo=mod.TZ)


class TestImageHelpers(unittest.TestCase):
    def test_pick_srcset_largest(self):
        self.assertEqual(mod._pick_srcset("a.jpg 300w, b.jpg 1200w, c.jpg 800w"), "b.jpg")
        self.assertEqual(mod._pick_srcset("only.jpg"), "only.jpg")
        self.assertEqual(mod._pick_srcset(""), "")

    def test_parse_image_size_avif(self):
        ispe = (struct.pack(">I", 20) + b"ispe" + b"\x00\x00\x00\x00"
                + struct.pack(">II", 1200, 800))
        data = b"\x00\x00\x00\x18ftypavif\x00\x00\x00\x00" + ispe
        self.assertEqual(mod.parse_image_size(data), (1200, 800))

    def test_parse_image_size_png(self):
        data = (b"\x89PNG\r\n\x1a\n" + struct.pack(">I", 13) + b"IHDR"
                + struct.pack(">II", 900, 500))
        self.assertEqual(mod.parse_image_size(data), (900, 500))

    def test_placeholder_default_image_is_bad(self):
        self.assertTrue(mod.image_url_bad(
            "https://t-res.focus-img.cn/front-end/image/pingfangdi-default.png"))
        self.assertTrue(mod.image_url_bad("https://example.com/a/default.jpg"))
        # 新浪图床路径里有 default 目录名，但文件名是真实图片，不误杀
        self.assertFalse(mod.image_url_bad(
            "https://k.sinaimg.cn/n/default/f8781c75/x/local_016.jpeg/w700.jpg"))

    def test_pick_best_image_upgrades_http_to_https(self):
        with mock.patch.object(mod, "image_quality",
                               return_value={"ok": True, "score": 10}):
            got = mod.pick_best_image(["http://n.sinaimg.cn/x.jpg"])
        self.assertEqual(got, "https://n.sinaimg.cn/x.jpg")

    def test_extract_page_images_srcset_and_jsonld(self):
        page = (
            '<html><head>'
            '<script type="application/ld+json">'
            '{"@type":"Article","image":"https://example.com/jsonld-hero.jpg"}'
            '</script></head><body>'
            '<img src="https://example.com/small.jpg" width="300" height="200" '
            'srcset="https://example.com/small.jpg 300w, https://example.com/big.jpg 1200w">'
            '<img src="https://example.com/body.jpg" width="800" height="500">'
            '</body></html>'
        )
        got = mod.extract_page_images(page, "https://example.com/news/1")
        self.assertEqual(got[0], "https://example.com/jsonld-hero.jpg")
        self.assertIn("https://example.com/big.jpg", got)
        self.assertNotIn("https://example.com/small.jpg", got)
        self.assertIn("https://example.com/body.jpg", got)


class TestPalette(unittest.TestCase):
    def test_rgb_and_expanded_color_names(self):
        got = mod.extract_palette("薄荷绿配奶茶色，再加 rgb(217, 164, 65)，樱花粉点缀")
        by_hex = {c["hex"]: c["name"] for c in got}
        self.assertIn("#A9D6C5", by_hex)   # 薄荷绿（新增颜色名）
        self.assertIn("#C9A689", by_hex)   # 奶茶
        self.assertIn("#D9A441", by_hex)   # rgb(217,164,65)
        self.assertIn("#FBDCE5", by_hex)   # 樱花粉
        self.assertLessEqual(len(got), 6)


class TestExtractArticle(unittest.TestCase):
    def test_jsonld_body_fallback(self):
        paras = [f"第{i}段正文内容用于测试爬虫提取是否能够正确工作继续写长。" for i in range(8)]
        body = "\n\n".join(paras)
        page = (
            '<html><head><meta name="description" content="页面描述内容用于兜底测试。">'
            '<script type="application/ld+json">'
            + '{"@type":"NewsArticle","articleBody":' + __import__("json").dumps(body, ensure_ascii=False) + '}'
            + '</script></head><body><p>短段。</p></body></html>'
        )
        with mock.patch.object(mod, "http_get", return_value=page):
            text, img, desc = mod.extract_article("https://example.com/a/1")
        self.assertIn("第3段正文内容", text)
        self.assertEqual(img, "")
        self.assertEqual(desc, "页面描述内容用于兜底测试。")

    def test_div_text_lines_fallback(self):
        lines = "".join(
            f"<div>第{i}行-div正文内容用于测试文本行兜底提取是否工作继续补充。</div>"
            for i in range(8))
        page = f"<html><body><article>{lines}</article></body></html>"
        with mock.patch.object(mod, "http_get", return_value=page):
            text, img, desc = mod.extract_article("https://example.com/a/2")
        self.assertIn("第5行-div正文内容", text)


class TestFreshnessGate(unittest.TestCase):
    def run_crawl(self, rounds_candidates, target=1):
        calls = []

        def fake_extract(url):
            calls.append(url)
            return LONG_TEXT, "", ""

        queries = [f"q{i + 1}" for i in range(len(rounds_candidates))]
        by_query = {f"q{i + 1}": c for i, c in enumerate(rounds_candidates)}
        with mock.patch.object(mod, "parse_rss", side_effect=lambda q: list(by_query[q])), \
             mock.patch.object(mod, "extract_article", side_effect=fake_extract), \
             mock.patch.object(mod.time, "sleep", lambda *_a: None):
            accepted, rounds = mod.crawl_subcategory(
                queries, ["油画"], TODAY, set(), set(),
                {"failed_sources": []}, target=target)
        return accepted, rounds, calls

    def test_old_deferred_fresh_wins_and_old_not_fetched(self):
        old = candidate("油画技法与创作讨论内容", "https://example.com/old", aware(2020, 1, 1))
        fresh = candidate("油画展览新作发布讨论", "https://example.com/fresh", aware(2026, 12, 23))
        accepted, rounds, calls = self.run_crawl([[old], [fresh]])
        self.assertEqual(rounds, 2)
        self.assertEqual([c for c in calls], ["https://example.com/fresh"])
        self.assertEqual(accepted[0]["sourceUrl"], "https://example.com/fresh")
        self.assertFalse(accepted[0]["stale"])
        self.assertEqual(accepted[0]["ageDays"], 1)

    def test_old_fills_only_after_all_rounds_least_old_first(self):
        c2020 = candidate("油画技法与创作讨论内容", "https://example.com/y2020", aware(2020, 1, 1))
        c2022 = candidate("油画展览作品赏析讨论内容", "https://example.com/y2022", aware(2022, 6, 1))
        c2021 = candidate("油画创作风格分析讨论内容", "https://example.com/y2021", aware(2021, 1, 1))
        accepted, rounds, calls = self.run_crawl([[c2020], [c2022], [c2021]])
        self.assertEqual(rounds, 3)
        self.assertEqual(accepted[0]["sourceUrl"], "https://example.com/y2022")
        self.assertTrue(accepted[0]["stale"])
        self.assertEqual(accepted[0]["publishedAt"], "2022-06-01")

    def test_unknown_date_not_disguised_as_today(self):
        unk = candidate("油画技法与创作讨论内容", "https://example.com/unk", None)
        accepted, rounds, calls = self.run_crawl([[unk]])
        self.assertEqual(accepted[0]["publishedAt"], "")
        self.assertFalse(accepted[0]["dateKnown"])
        self.assertIsNone(accepted[0]["ageDays"])

    def test_future_date_penalized(self):
        kw = ["油画"]
        future = {"title": "油画展览新作发布讨论", "desc": "油画展览讨论内容。",
                  "url": "https://example.com/future", "published": aware(2027, 1, 1)}
        today_c = dict(future, url="https://example.com/today", published=aware(2026, 12, 24))
        self.assertLess(mod.score_candidate(future, kw, TODAY),
                        mod.score_candidate(today_c, kw, TODAY))


if __name__ == "__main__":
    unittest.main(verbosity=2)
