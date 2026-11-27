#!/usr/bin/env python3
"""Fetch recent Ferrari and Michael Schumacher headlines into data/news.json."""

from __future__ import annotations

import json
import re
import ssl
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "news.json"
UA = "MyRed4ReFanSite/1.0 (Ferrari fan site news refresh; +https://www.myred4re.com)"

FEEDS = [
    {
        "topic": "ferrari",
        "url": (
            "https://news.google.com/rss/search?"
            "q=Ferrari+(F1+OR+Formula+1+OR+Scuderia)+when:7d&hl=en-US&gl=US&ceid=US:en"
        ),
        "limit": 16,
    },
    {
        "topic": "schumacher",
        "url": (
            "https://news.google.com/rss/search?"
            "q=%22Michael+Schumacher%22+(Ferrari+OR+F1+OR+%22Formula+1%22+OR+%22Formula+One%22)"
            "+when:14d&hl=en-US&gl=US&ceid=US:en"
        ),
        "limit": 8,
    },
]

# Drop obvious false positives (other people, unrelated obituaries).
SCHUMACHER_BLOCK = re.compile(
    r"\bobituar|\bfuneral|\bpassed away\b|\br\.i\.p\.|\brest in peace",
    re.I,
)
SCHUMACHER_KEEP = re.compile(
    r"michael schumacher|schumacher.?s ferrari|f2004|ferrari-era|formula 1|formula one|\bf1\b",
    re.I,
)
OTHER_PERSON = re.compile(r"\b[a-z]+ michael schumacher\b", re.I)


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    ctx = ssl.create_default_context()
    with urllib.request.urlopen(req, timeout=30, context=ctx) as resp:
        return resp.read()


def iso_date(pub: str) -> str:
    try:
        return parsedate_to_datetime(pub).astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    except Exception:
        return pub


def parse_feed(xml_bytes: bytes, topic: str, limit: int) -> list[dict]:
    root = ET.fromstring(xml_bytes)
    items = []
    seen: set[str] = set()
    for node in root.findall(".//item"):
        title = (node.findtext("title") or "").strip()
        link = (node.findtext("link") or "").strip()
        source = (node.findtext("source") or "").strip()
        pub = (node.findtext("pubDate") or "").strip()
        key = re.sub(r"\s+", " ", title.lower())
        if not title or not link or key in seen:
            continue
        if topic == "schumacher":
            if OTHER_PERSON.search(title) and not re.search(r"\bmichael schumacher\b", title, re.I):
                continue
            # "Robert Michael Schumacher Obituary"
            if SCHUMACHER_BLOCK.search(title) and not re.search(r"ferrari|\bf1\b|formula", title, re.I):
                continue
            if not SCHUMACHER_KEEP.search(title):
                continue
        seen.add(key)
        items.append(
            {
                "title": title,
                "link": link,
                "source": source,
                "published": iso_date(pub),
                "publishedRaw": pub,
                "topic": topic,
            }
        )
        if len(items) >= limit:
            break
    return items


def main() -> int:
    collected: list[dict] = []
    seen_titles: set[str] = set()
    for feed in FEEDS:
        try:
            xml_bytes = fetch(feed["url"])
            batch = parse_feed(xml_bytes, feed["topic"], feed["limit"])
        except Exception as exc:
            print(f"WARN: could not fetch {feed['topic']} news: {exc}")
            continue
        for item in batch:
            key = re.sub(r"\s+", " ", item["title"].lower())
            if key in seen_titles:
                continue
            seen_titles.add(key)
            collected.append(item)
        print(f"{feed['topic']}: {len(batch)} headlines")

    payload = {
        "updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "Google News RSS: Ferrari F1/Scuderia (7 days) and Michael Schumacher (14 days)",
        "items": collected,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(collected)} headlines to {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
