"""Headlines from Go federations' public RSS feeds, fetched and cached by the server.

Only the title, link and date are kept; the articles stay on their own sites.
"""

from __future__ import annotations

import time
import urllib.request
from collections.abc import Callable
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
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


def fetch_url(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "weiqi_zero news reader"})
    with urllib.request.urlopen(request, timeout=6) as response:
        return response.read(MAX_BYTES + 1)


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
            headlines.append(Headline(title=title[:160], link=link, source=source, date=day))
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
