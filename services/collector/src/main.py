import logging
from threading import Thread
import time

from .config import settings
from .db import (
    get_monitored_page,
    get_watched_post,
    list_active_monitored_pages,
    list_watched_posts,
    mark_page_collected,
    mark_post_comments_collected,
    ping_database,
    save_comments,
    save_posts,
)
from .facebook import collect_page_posts, collect_post_comments
from .trigger_server import serve_trigger_api


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("collector")


def main() -> None:
    logger.info(
        "collector starting timezone=%s interval=%ss max_pages=%s max_posts=%s headless=%s run_once=%s",
        settings.timezone,
        settings.collection_interval_seconds,
        settings.max_pages_per_cycle,
        settings.max_posts_per_page,
        settings.browser_headless,
        settings.collector_run_once,
    )
    ping_database()
    logger.info("database connection ok")

    api_thread = Thread(
        target=serve_trigger_api,
        args=(collect_single_page, collect_single_post_comments),
        daemon=True,
        name="collector-trigger-api",
    )
    api_thread.start()
    logger.info("collector trigger api started port=%s", settings.collector_http_port)

    if settings.collector_run_once:
        run_collection_cycle()
        return

    while True:
        run_collection_cycle()
        time.sleep(settings.collection_interval_seconds)


def run_collection_cycle() -> None:
    pages = list_active_monitored_pages(settings.max_pages_per_cycle)
    logger.info("starting collection cycle active_pages=%s", len(pages))

    for monitored_page in pages:
        try:
            collect_single_page(monitored_page.id)
        except Exception:
            logger.exception("automatic collection failed page_id=%s", monitored_page.id)

    watched_posts = list_watched_posts(settings.max_watched_posts_per_cycle)
    logger.info("starting watched-comment cycle watched_posts=%s", len(watched_posts))

    for watched_post in watched_posts:
        try:
            collect_single_post_comments(watched_post.id)
        except Exception:
            logger.exception("automatic watched-comment collection failed post_id=%s", watched_post.id)


def collect_single_page(page_id: int) -> dict:
    monitored_page = get_monitored_page(page_id)
    if monitored_page is None:
        raise ValueError(f"Monitored page id={page_id} not found.")

    if not monitored_page.page_url:
        raise ValueError(f"Monitored page id={page_id} has no page URL.")

    try:
        posts = collect_page_posts(monitored_page)

        if posts:
            saved_count = save_posts(monitored_page.id, posts)
            logger.info(
                "page collected page_id=%s posts_found=%s posts_saved=%s",
                monitored_page.id,
                len(posts),
                saved_count,
            )
            return {
                "page_id": monitored_page.id,
                "page_name": monitored_page.page_name,
                "posts_found": len(posts),
                "posts_saved": saved_count,
                "status": "ok",
            }

        mark_page_collected(monitored_page.id)
        logger.info("page collected page_id=%s no posts parsed", monitored_page.id)
        return {
            "page_id": monitored_page.id,
            "page_name": monitored_page.page_name,
            "posts_found": 0,
            "posts_saved": 0,
            "status": "ok",
        }
    except Exception:
        logger.exception(
            "page collection failed page_id=%s url=%s",
            monitored_page.id,
            monitored_page.page_url,
        )
        raise


def collect_single_post_comments(post_id: int) -> dict:
    watched_post = get_watched_post(post_id)
    if watched_post is None:
        raise ValueError(f"Watched post id={post_id} not found or watch mode is not enabled.")

    try:
        comments = collect_post_comments(watched_post)

        if comments:
            saved_count = save_comments(watched_post.id, watched_post.page_id, comments)
            logger.info(
                "watched comments collected post_id=%s comments_found=%s comments_saved=%s",
                watched_post.id,
                len(comments),
                saved_count,
            )
            return {
                "post_id": watched_post.id,
                "page_id": watched_post.page_id,
                "page_name": watched_post.page_name,
                "comments_found": len(comments),
                "comments_saved": saved_count,
                "status": "ok",
            }

        mark_post_comments_collected(watched_post.id)
        logger.info("watched comments collected post_id=%s no comments parsed", watched_post.id)
        return {
            "post_id": watched_post.id,
            "page_id": watched_post.page_id,
            "page_name": watched_post.page_name,
            "comments_found": 0,
            "comments_saved": 0,
            "status": "ok",
        }
    except Exception:
        logger.exception("watched comment collection failed post_id=%s url=%s", watched_post.id, watched_post.post_url)
        raise


if __name__ == "__main__":
    main()
