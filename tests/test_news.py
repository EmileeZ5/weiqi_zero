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


def test_no_pictures_are_taken_from_the_news_sites():
    data = (
        b"<rss><channel><item><title>T</title><link>https://www.eurogofed.org/a</link>"
        b"<pubDate>Mon, 14 Dec 2020 10:00:00 +0000</pubDate>"
        b"<description><![CDATA[<img src='https://www.eurogofed.org/p.jpg'>]]></description>"
        b"</item></channel></rss>"
    )
    [item] = parse_feed(data, "European Go Federation")
    assert not hasattr(item, "image")
