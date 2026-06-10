from __future__ import annotations

from datetime import datetime
import hashlib
import logging
import re
from urllib.parse import parse_qs, urlencode, urljoin, urlparse

from bs4 import BeautifulSoup
from playwright.sync_api import Page, sync_playwright

from .config import settings
from .models import CollectedComment, CollectedPost, MonitoredPage, WatchedPost


logger = logging.getLogger("collector.facebook")

POST_URL_PATTERNS = (
    "/posts/",
    "/videos/",
    "/photos/",
    "/permalink/",
    "story.php",
)

COMMENT_URL_PATTERNS = (
    "comment_id=",
    "reply_comment_id=",
    "/comment/replies/",
)

METADATA_PATTERNS = (
    re.compile(r"^\d+\s*(วินาที|นาที|ชั่วโมง|วัน|สัปดาห์|เดือน|ปี)$"),
    re.compile(r"^\d+\s*(s|m|h|d|w|mo|y)$", re.IGNORECASE),
    re.compile(r"^แชร์กับ\s+สาธารณะ$"),
    re.compile(r"^สาธารณะ$"),
    re.compile(r"^(ถูกใจ|แสดงความคิดเห็น|แชร์|Like|Comment|Share)$", re.IGNORECASE),
    re.compile(r"^\d+\s*(ถูกใจ|ความคิดเห็น|แชร์|likes?|comments?|shares?)$", re.IGNORECASE),
)


def collect_page_posts(monitored_page: MonitoredPage) -> list[CollectedPost]:
    logger.info("collecting page id=%s name=%s url=%s", monitored_page.id, monitored_page.page_name, monitored_page.page_url)

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=settings.browser_headless)
        try:
            page = browser.new_page()
            html = load_page_html(page, monitored_page.page_url)
            return parse_posts_from_html(monitored_page, html)
        finally:
            browser.close()


def collect_post_comments(watched_post: WatchedPost) -> list[CollectedComment]:
    logger.info("collecting watched comments post_id=%s url=%s", watched_post.id, watched_post.post_url)

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=settings.browser_headless)
        try:
            page = browser.new_page()
            html = load_post_comments_html(page, watched_post.post_url)
            return parse_comments_from_html(watched_post, html)
        finally:
            browser.close()


def load_page_html(page: Page, page_url: str) -> str:
    page.goto(page_url, wait_until="domcontentloaded", timeout=60_000)
    page.wait_for_timeout(2_000)

    for _ in range(settings.page_scroll_rounds):
        page.mouse.wheel(0, 6000)
        page.wait_for_timeout(settings.page_scroll_pause_ms)

    return page.content()


def load_post_comments_html(page: Page, post_url: str) -> str:
    page.goto(post_url, wait_until="domcontentloaded", timeout=60_000)
    page.wait_for_timeout(2_500)

    expand_comment_sections(page)

    for _ in range(max(settings.page_scroll_rounds, 2)):
        page.mouse.wheel(0, 4000)
        page.wait_for_timeout(settings.page_scroll_pause_ms)
        expand_comment_sections(page)

    return page.content()


def parse_posts_from_html(monitored_page: MonitoredPage, html: str) -> list[CollectedPost]:
    soup = BeautifulSoup(html, "html.parser")
    anchors = soup.find_all("a", href=True)
    seen_urls: set[str] = set()
    posts: list[CollectedPost] = []

    for anchor in anchors:
        href = anchor.get("href", "").strip()
        normalized_post_url = normalize_post_url(monitored_page.page_url, href)
        if not normalized_post_url or normalized_post_url in seen_urls:
            continue

        seen_urls.add(normalized_post_url)
        container, text = find_post_container_and_text(anchor)

        if not text:
            continue

        published_at = parse_datetime(container)
        post = build_collected_post(
            monitored_page=monitored_page,
            post_url=normalized_post_url,
            post_text=text,
            published_at=published_at,
            raw_html=str(container)[:50_000] if container else str(anchor)[:50_000],
        )
        posts.append(post)

        if len(posts) >= settings.max_posts_per_page:
            break

    logger.info("parsed posts page_id=%s count=%s", monitored_page.id, len(posts))
    return posts


def parse_comments_from_html(watched_post: WatchedPost, html: str) -> list[CollectedComment]:
    soup = BeautifulSoup(html, "html.parser")
    anchors = soup.find_all("a", href=True)
    seen_urls: set[str] = set()
    seen_signatures: set[tuple[str, str]] = set()
    comments: list[CollectedComment] = []

    for anchor in anchors:
        href = anchor.get("href", "").strip()
        normalized_comment_url = normalize_comment_url(watched_post.post_url, href)
        if not normalized_comment_url or normalized_comment_url in seen_urls:
            continue

        seen_urls.add(normalized_comment_url)
        container, comment_text = find_comment_container_and_text(anchor, watched_post.post_text)
        if not comment_text:
            continue

        commenter_name = extract_commenter_name(anchor, container, watched_post.page_name)
        if watched_post.post_text and (comment_text in watched_post.post_text or watched_post.post_text in comment_text):
            continue

        signature = (
            normalize_text(commenter_name or watched_post.page_name),
            normalize_text(comment_text),
        )
        if signature in seen_signatures:
            continue
        seen_signatures.add(signature)

        comments.append(
            CollectedComment(
                post_id=watched_post.id,
                page_id=watched_post.page_id,
                comment_url=normalized_comment_url,
                external_comment_id=extract_external_comment_id(normalized_comment_url),
                commenter_name=commenter_name,
                comment_text=comment_text,
                reaction_count=extract_engagement_count(str(container), "reaction"),
                commented_at=parse_datetime(container),
            )
        )

        if len(comments) >= settings.max_comments_per_post:
            break

    logger.info("parsed watched comments post_id=%s count=%s", watched_post.id, len(comments))
    return comments


def normalize_post_url(base_url: str, href: str) -> str | None:
    lowered = href.lower()
    if not any(pattern in lowered for pattern in POST_URL_PATTERNS):
        return None

    if href.startswith("#") or href.startswith("javascript:"):
        return None

    full_url = urljoin(base_url, href)
    parsed = urlparse(full_url)

    if "facebook.com" not in parsed.netloc.lower() and "fb.com" not in parsed.netloc.lower():
        return None

    normalized_netloc = "www.facebook.com"
    normalized_path = parsed.path.rstrip("/")
    normalized_query = ""

    if normalized_path.endswith("/story.php") or normalized_path == "/story.php":
      query = parse_qs(parsed.query)
      essential_params = {}
      if "story_fbid" in query:
          essential_params["story_fbid"] = query["story_fbid"][0]
      if "id" in query:
          essential_params["id"] = query["id"][0]
      normalized_query = urlencode(essential_params)

    return parsed._replace(
        scheme="https",
        netloc=normalized_netloc,
        path=normalized_path,
        query=normalized_query,
        fragment="",
    ).geturl()


def normalize_comment_url(base_url: str, href: str) -> str | None:
    lowered = href.lower()
    if not any(pattern in lowered for pattern in COMMENT_URL_PATTERNS):
        return None
    if href.startswith("#") or href.startswith("javascript:"):
        return None

    full_url = urljoin(base_url, href)
    parsed = urlparse(full_url)
    if "facebook.com" not in parsed.netloc.lower() and "fb.com" not in parsed.netloc.lower():
        return None

    query = parse_qs(parsed.query)
    essential_params: dict[str, str] = {}
    for key in ("comment_id", "reply_comment_id", "story_fbid", "id", "fbid"):
        if key in query and query[key]:
            essential_params[key] = query[key][0]

    return parsed._replace(
        scheme="https",
        netloc="www.facebook.com",
        path=parsed.path.rstrip("/"),
        query=urlencode(essential_params),
        fragment="",
    ).geturl()


def normalize_text(text: str) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    return text[:10_000]


def find_post_container_and_text(anchor) -> tuple[object, str]:
    best_container = anchor.find_parent(["div", "article", "section", "li"]) or anchor.parent
    best_text = ""

    current = anchor
    for _ in range(12):
        current = getattr(current, "parent", None)
        if current is None or getattr(current, "name", None) == "body":
            break

        if getattr(current, "name", None) not in {"div", "article", "section", "li"}:
            continue

        candidate_text = extract_post_text(current)
        if len(candidate_text) > len(best_text):
            best_container = current
            best_text = candidate_text

        if len(best_text) >= 280:
            break

    return best_container, best_text


def find_comment_container_and_text(anchor, post_text: str | None) -> tuple[object, str]:
    best_container = anchor.find_parent(["div", "article", "section", "li"]) or anchor.parent
    best_text = ""

    current = anchor
    for _ in range(10):
        current = getattr(current, "parent", None)
        if current is None or getattr(current, "name", None) == "body":
            break

        if getattr(current, "name", None) not in {"div", "article", "section", "li"}:
            continue

        candidate_text = extract_comment_text(current, post_text)
        if len(candidate_text) > len(best_text):
            best_container = current
            best_text = candidate_text

        if 20 <= len(best_text) <= 500:
            break

    return best_container, best_text


def extract_post_text(container) -> str:
    segments: list[str] = []
    seen: set[str] = set()

    for raw_segment in container.stripped_strings:
        segment = normalize_text(raw_segment)
        if not segment or segment in seen:
            continue
        if is_metadata_segment(segment):
            continue
        if segment.startswith("http://") or segment.startswith("https://"):
            continue
        if len(segment) < 3:
            continue

        seen.add(segment)
        segments.append(segment)

    if not segments:
        return ""

    if len(segments) == 1:
        return segments[0][:10_000]

    combined = " ".join(segments[:6])
    return normalize_text(combined)


def extract_comment_text(container, post_text: str | None) -> str:
    segments: list[str] = []
    seen: set[str] = set()
    post_preview = normalize_text(post_text or "")

    for raw_segment in container.stripped_strings:
        segment = normalize_text(raw_segment)
        if not segment or segment in seen:
            continue
        if is_metadata_segment(segment):
            continue
        if segment.startswith("http://") or segment.startswith("https://"):
            continue
        if len(segment) < 2:
            continue
        if post_preview and segment in post_preview:
            continue

        seen.add(segment)
        segments.append(segment)

    if not segments:
        return ""

    combined = " ".join(segments[:4])
    normalized = normalize_text(combined)
    if len(normalized) > 800:
        return normalized[:800]
    return normalized


def is_metadata_segment(segment: str) -> bool:
    return any(pattern.match(segment) for pattern in METADATA_PATTERNS)


def parse_datetime(container) -> datetime | None:
    if container is None:
        return None

    time_node = container.find("time")
    if not time_node:
        return None

    for attribute in ("datetime", "title", "aria-label"):
        raw_value = time_node.get(attribute)
        if not raw_value:
            continue

        parsed = try_parse_datetime(raw_value)
        if parsed:
            return parsed

    text_value = time_node.get_text(" ", strip=True)
    return try_parse_datetime(text_value)


def extract_commenter_name(anchor, container, fallback_name: str) -> str | None:
    if anchor.get_text(" ", strip=True):
        name = normalize_text(anchor.get_text(" ", strip=True))
        if 2 <= len(name) <= 255 and not is_metadata_segment(name):
            return name

    if container is not None:
        for candidate_anchor in container.find_all("a", href=True, limit=6):
            raw_name = normalize_text(candidate_anchor.get_text(" ", strip=True))
            if 2 <= len(raw_name) <= 255 and not is_metadata_segment(raw_name):
                return raw_name

    return fallback_name or None


def try_parse_datetime(raw_value: str) -> datetime | None:
    candidate = raw_value.strip()
    if not candidate:
        return None

    candidate = candidate.replace("Z", "+00:00")

    try:
        return datetime.fromisoformat(candidate)
    except ValueError:
        return None


def build_collected_post(
    monitored_page: MonitoredPage,
    post_url: str,
    post_text: str,
    published_at: datetime | None,
    raw_html: str,
) -> CollectedPost:
    content_hash = hashlib.sha256(f"{post_url}\n{post_text}".encode("utf-8")).hexdigest()
    raw_json = {
        "page_name": monitored_page.page_name,
        "page_url": monitored_page.page_url,
        "collected_via": "playwright",
        "post_preview": post_text[:500],
    }

    return CollectedPost(
        post_url=post_url,
        external_post_id=extract_external_post_id(post_url),
        author_name=monitored_page.page_name,
        post_text=post_text,
        reaction_count=extract_engagement_count(raw_html, "reaction"),
        comment_count=extract_engagement_count(raw_html, "comment"),
        share_count=extract_engagement_count(raw_html, "share"),
        published_at=published_at,
        raw_html=raw_html,
        raw_json=raw_json,
        content_hash=content_hash,
    )


def extract_external_comment_id(comment_url: str) -> str | None:
    parsed = urlparse(comment_url)
    query = parse_qs(parsed.query)
    if query.get("comment_id"):
        return query["comment_id"][0]
    if query.get("reply_comment_id"):
        return query["reply_comment_id"][0]

    match = re.search(r"/comment/replies/([^/?&]+)", parsed.path)
    if match:
        return match.group(1)

    return None


def extract_external_post_id(post_url: str) -> str | None:
    match = re.search(r"/(?:posts|videos|photos|permalink)/([^/?&]+)", post_url)
    if match:
        return match.group(1)

    parsed = urlparse(post_url)
    if parsed.query:
        query_map = dict(
            item.split("=", 1)
            for item in parsed.query.split("&")
            if "=" in item
        )
        return query_map.get("story_fbid") or query_map.get("fbid")

    return None


def extract_engagement_count(raw_html: str, keyword: str) -> int:
    pattern = re.compile(rf"(\d[\d,\.]*)\s+{keyword}s?", re.IGNORECASE)
    match = pattern.search(BeautifulSoup(raw_html, "html.parser").get_text(" ", strip=True))
    if not match:
        return 0

    raw_number = match.group(1).replace(",", "")
    try:
        return int(float(raw_number))
    except ValueError:
        return 0


def expand_comment_sections(page: Page) -> None:
    patterns = (
        "See more comments",
        "View more comments",
        "Most relevant",
        "ความคิดเห็นเพิ่มเติม",
        "ดูความคิดเห็นเพิ่มเติม",
    )

    for pattern in patterns:
        try:
            locator = page.get_by_text(pattern, exact=False).first
            if locator.count() > 0:
                locator.click(timeout=1_500)
                page.wait_for_timeout(800)
        except Exception:
            continue
