from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True)
class MonitoredPage:
    id: int
    page_name: str
    page_url: str
    page_category: str | None
    province: str | None


@dataclass(frozen=True)
class CollectedPost:
    post_url: str
    external_post_id: str | None
    author_name: str | None
    post_text: str | None
    reaction_count: int
    comment_count: int
    share_count: int
    published_at: datetime | None
    raw_html: str | None
    raw_json: dict | None
    content_hash: str


@dataclass(frozen=True)
class WatchedPost:
    id: int
    page_id: int
    page_name: str
    post_url: str
    author_name: str | None
    post_text: str | None


@dataclass(frozen=True)
class CollectedComment:
    post_id: int
    page_id: int
    comment_url: str
    external_comment_id: str | None
    commenter_name: str | None
    comment_text: str | None
    reaction_count: int
    commented_at: datetime | None
