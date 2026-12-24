"""Tests for the news headlines (no network: the feeds are made up here)."""

from fastapi.testclient import TestClient

from weiqi_zero.server.app import create_app
from weiqi_zero.server.news import News, parse_feed


def feed(*items):
    body = "".join(
        f"<item><title>{t}</title><link>{u}</link><pubDate>{d}</pubDate></item>"
        for t, u, d in items
    )
    return f"<rss><channel>{body}</channel></rss>".encode()


DATE = "Tue, 01 Dec 2020 10:00:00 +0000"


def test_reads_titles_links_and_dates():
    [item] = parse_feed(feed(("Cup  final", "https://example.org/a", DATE)), "EGF")
    assert (item.title, item.link, item.date) == ("Cup final", "https://example.org/a", "2020-12-01")


def test_skips_unsafe_links_bad_dates_and_broken_xml():
    data = feed(("x", "javascript:alert(1)", DATE), ("y", "https://example.org/y", "soon"))
    assert parse_feed(data, "EGF") == []
    assert parse_feed(b"<rss><not closed", "EGF") == []
    assert parse_feed(b'<!DOCTYPE a [<!ENTITY b "c">]><rss/>', "EGF") == []


def test_fetches_once_an_hour_and_keeps_old_news_if_sites_are_down():
    now = [0.0]
    calls = []
    down = [False]

    def fetch(url):
        calls.append(url)
        if down[0]:
            raise OSError("offline")
        return feed(("News", "https://example.org/n", DATE))

    news = News(fetch, clock=lambda: now[0])
    assert len(news.latest()) == 3
    news.latest()
    assert len(calls) == 3
    now[0], down[0] = 4000.0, True
    assert len(news.latest()) == 3
    assert len(calls) == 6


def test_the_route_is_empty_unless_a_fetcher_is_given():
    assert TestClient(create_app()).get("/news").json() == []


def test_a_story_picture_is_kept_only_from_the_news_site_itself():
    def feed(src):
        return (
            "<rss><channel><item><title>T</title><link>https://www.eurogofed.org/a</link>"
            "<pubDate>Mon, 14 Dec 2026 10:00:00 +0000</pubDate>"
            f"<description><![CDATA[<img alt='' src='{src}'>]]></description>"
            "</item></channel></rss>"
        ).encode()

    own = "https://www.eurogofed.org/p.jpg"
    assert parse_feed(feed(own), "European Go Federation")[0].image == own
    for bad in ("https://tracker.example/p.jpg", "http://www.eurogofed.org/p.jpg", "javascript:x"):
        assert parse_feed(feed(bad), "European Go Federation")[0].image == ""
