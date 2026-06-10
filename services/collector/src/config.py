from dataclasses import dataclass
import os


@dataclass(frozen=True)
class Settings:
    database_url: str = os.getenv(
        "DATABASE_URL",
        "postgresql://social_user:social_password@localhost:5432/social_listening",
    )
    timezone: str = os.getenv("TZ", "Asia/Bangkok")
    collection_interval_seconds: int = int(os.getenv("COLLECTION_INTERVAL_SECONDS", "900"))
    max_pages_per_cycle: int = int(os.getenv("MAX_PAGES_PER_CYCLE", "20"))
    max_posts_per_page: int = int(os.getenv("MAX_POSTS_PER_PAGE", "10"))
    max_watched_posts_per_cycle: int = int(os.getenv("MAX_WATCHED_POSTS_PER_CYCLE", "20"))
    max_comments_per_post: int = int(os.getenv("MAX_COMMENTS_PER_POST", "20"))
    page_scroll_rounds: int = int(os.getenv("PAGE_SCROLL_ROUNDS", "3"))
    page_scroll_pause_ms: int = int(os.getenv("PAGE_SCROLL_PAUSE_MS", "1500"))
    browser_headless: bool = os.getenv("BROWSER_HEADLESS", "true").lower() != "false"
    collector_run_once: bool = os.getenv("COLLECTOR_RUN_ONCE", "false").lower() == "true"
    collector_http_port: int = int(os.getenv("COLLECTOR_HTTP_PORT", "8080"))


settings = Settings()
