"""Headlines from Go federations' public RSS feeds, fetched and cached by the server.

Only the title, link, date and the address of the story's picture are kept; the
articles and photos stay on their own sites.
"""

from __future__ import annotations

import re
import time
import urllib.request
from collections.abc import Callable
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit
from xml.etree import ElementTree

from pydantic import BaseModel

FEEDS = {
    "European Go Federation": "https://www.eurogofed.org/feed/",
    "British Go Association": "https://britgo.org/rss.xml",
    "International Go Federation": "https://www.intergofed.org/feed",
}
MAX_BYTES = 1_000_000
CACHE_SECONDS = 3600


class Headline(BaseModel):
    title: str
    link: str
    source: str
    date: str  # YYYY-MM-DD
    image: str = ""  # a picture from the story, if the feed has a usable one


def fetch_url(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "weiqi_zero news reader"})
    with urllib.request.urlopen(request, timeout=6) as response:
        return response.read(MAX_BYTES + 1)


def story_image(item: ElementTree.Element, site: str) -> str:
    """The first picture in the story, only if the news site itself hosts it."""
    body = item.findtext("{http://purl.org/rss/1.0/modules/content/}encoded") or ""
    body += item.findtext("description") or ""
    for url in re.findall(r"""<img[^>]+?src=["'](https://[^"'\s<>]+)["']""", body):
        if urlsplit(url).netloc == site:
            return url[:500]
    return ""


def parse_feed(data: bytes, source: str) -> list[Headline]:
    """Read an RSS feed, skipping anything odd rather than trusting it."""
    # No custom XML entities (and no UTF-16, which would hide them from this check).
    if len(data) > MAX_BYTES or b"<!ENTITY" in data or b"\x00" in data:
        return []
    try:
        root = ElementTree.fromstring(data)
    except ElementTree.ParseError:
        return []
    headlines = []
    for item in root.iter("item"):
        title = " ".join((item.findtext("title") or "").split())
        link = (item.findtext("link") or "").strip()
        try:
            when = parsedate_to_datetime(item.findtext("pubDate") or "")
        except (TypeError, ValueError):
            continue
        # Only web links: never a javascript: address.
        if title and link.startswith(("https://", "http://")):
            day = when.date().isoformat()
            site = urlsplit(FEEDS.get(source, "")).netloc
            headlines.append(
                Headline(
                    title=title[:160],
                    link=link,
                    source=source,
                    date=day,
                    image=story_image(item, site),
                )
            )
    return headlines


class News:
    """The newest headlines, refreshed at most once an hour."""

    def __init__(
        self,
        fetch: Callable[[str], bytes] | None,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.fetch = fetch
        self.clock = clock
        self._items: list[Headline] = []
        self._at: float | None = None

    def latest(self, limit: int = 6) -> list[Headline]:
        if self.fetch is None:
            return []
        if self._at is None or self.clock() - self._at > CACHE_SECONDS:
            self._at = self.clock()
            found: list[Headline] = []
            for source, url in FEEDS.items():
                try:
                    # Two from each, so one busy site does not fill the list.
                    items = parse_feed(self.fetch(url), source)
                except (OSError, ValueError):
                    continue
                today = datetime.now(UTC).date().isoformat()
                past = [item for item in items if item.date <= today]
                found += sorted(past, key=lambda item: item.date, reverse=True)[:2]
            if found:  # keep the old headlines if every site is down
                self._items = sorted(found, key=lambda item: item.date, reverse=True)
        return self._items[:limit]
