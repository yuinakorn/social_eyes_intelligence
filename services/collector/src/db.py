from contextlib import contextmanager
from datetime import datetime
import logging

import psycopg

from .config import settings
from .models import CollectedComment, CollectedPost, MonitoredPage, WatchedPost


logger = logging.getLogger("collector.db")


@contextmanager
def get_connection():
    with psycopg.connect(settings.database_url) as conn:
        yield conn


def ping_database() -> None:
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1;")


def list_active_monitored_pages(limit: int) -> list[MonitoredPage]:
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, page_name, page_url, page_category, province
                FROM monitored_pages
                WHERE is_active = TRUE
                ORDER BY COALESCE(last_collected_at, TIMESTAMP '1970-01-01') ASC, id ASC
                LIMIT %s
                """,
                (limit,),
            )
            rows = cur.fetchall()

    return [
        MonitoredPage(
            id=row[0],
            page_name=row[1],
            page_url=row[2],
            page_category=row[3],
            province=row[4],
        )
        for row in rows
    ]


def get_monitored_page(page_id: int) -> MonitoredPage | None:
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, page_name, page_url, page_category, province
                FROM monitored_pages
                WHERE id = %s
                LIMIT 1
                """,
                (page_id,),
            )
            row = cur.fetchone()

    if row is None:
        return None

    return MonitoredPage(
        id=row[0],
        page_name=row[1],
        page_url=row[2],
        page_category=row[3],
        province=row[4],
    )


def list_watched_posts(limit: int) -> list[WatchedPost]:
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    fp.id,
                    fp.page_id,
                    mp.page_name,
                    fp.post_url,
                    fp.author_name,
                    fp.post_text
                FROM fb_posts fp
                JOIN monitored_pages mp ON mp.id = fp.page_id
                WHERE fp.watch_comments = TRUE
                ORDER BY COALESCE(fp.last_comments_collected_at, TIMESTAMP '1970-01-01') ASC, fp.id ASC
                LIMIT %s
                """,
                (limit,),
            )
            rows = cur.fetchall()

    return [
        WatchedPost(
            id=row[0],
            page_id=row[1],
            page_name=row[2],
            post_url=row[3],
            author_name=row[4],
            post_text=row[5],
        )
        for row in rows
    ]


def get_watched_post(post_id: int) -> WatchedPost | None:
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    fp.id,
                    fp.page_id,
                    mp.page_name,
                    fp.post_url,
                    fp.author_name,
                    fp.post_text
                FROM fb_posts fp
                JOIN monitored_pages mp ON mp.id = fp.page_id
                WHERE fp.id = %s
                  AND fp.watch_comments = TRUE
                LIMIT 1
                """,
                (post_id,),
            )
            row = cur.fetchone()

    if row is None:
        return None

    return WatchedPost(
        id=row[0],
        page_id=row[1],
        page_name=row[2],
        post_url=row[3],
        author_name=row[4],
        post_text=row[5],
    )


def save_posts(page_id: int, posts: list[CollectedPost]) -> int:
    inserted_or_updated = 0

    with get_connection() as conn:
        with conn.cursor() as cur:
            for post in posts:
                params = (
                    page_id,
                    post.external_post_id,
                    post.post_url,
                    post.author_name,
                    post.post_text,
                    post.reaction_count,
                    post.comment_count,
                    post.share_count,
                    post.published_at,
                    post.raw_html,
                    psycopg.types.json.Jsonb(post.raw_json) if post.raw_json is not None else None,
                    post.content_hash,
                )

                if post.external_post_id:
                    cur.execute(
                        """
                        INSERT INTO fb_posts (
                            page_id,
                            external_post_id,
                            post_url,
                            author_name,
                            post_text,
                            reaction_count,
                            comment_count,
                            share_count,
                            published_at,
                            raw_html,
                            raw_json,
                            content_hash
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s)
                        ON CONFLICT (page_id, external_post_id) WHERE external_post_id IS NOT NULL DO UPDATE SET
                            post_url = EXCLUDED.post_url,
                            author_name = EXCLUDED.author_name,
                            post_text = EXCLUDED.post_text,
                            reaction_count = EXCLUDED.reaction_count,
                            comment_count = EXCLUDED.comment_count,
                            share_count = EXCLUDED.share_count,
                            published_at = EXCLUDED.published_at,
                            raw_html = EXCLUDED.raw_html,
                            raw_json = EXCLUDED.raw_json,
                            content_hash = EXCLUDED.content_hash,
                            collected_at = now()
                        """,
                        params,
                    )
                else:
                    cur.execute(
                        """
                        INSERT INTO fb_posts (
                            page_id,
                            external_post_id,
                            post_url,
                            author_name,
                            post_text,
                            reaction_count,
                            comment_count,
                            share_count,
                            published_at,
                            raw_html,
                            raw_json,
                            content_hash
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s)
                        ON CONFLICT (post_url) DO UPDATE SET
                            page_id = EXCLUDED.page_id,
                            external_post_id = EXCLUDED.external_post_id,
                            author_name = EXCLUDED.author_name,
                            post_text = EXCLUDED.post_text,
                            reaction_count = EXCLUDED.reaction_count,
                            comment_count = EXCLUDED.comment_count,
                            share_count = EXCLUDED.share_count,
                            published_at = EXCLUDED.published_at,
                            raw_html = EXCLUDED.raw_html,
                            raw_json = EXCLUDED.raw_json,
                            content_hash = EXCLUDED.content_hash,
                            collected_at = now()
                        """,
                        params,
                    )

                inserted_or_updated += 1

            cur.execute(
                """
                UPDATE monitored_pages
                SET last_collected_at = %s,
                    updated_at = now()
                WHERE id = %s
                """,
                (datetime.utcnow(), page_id),
            )

        conn.commit()

    return inserted_or_updated


def save_comments(post_id: int, page_id: int, comments: list[CollectedComment]) -> int:
    inserted_or_updated = 0

    with get_connection() as conn:
        with conn.cursor() as cur:
            for comment in comments:
                params = (
                    comment.post_id,
                    comment.page_id,
                    comment.external_comment_id,
                    comment.comment_url,
                    comment.commenter_name,
                    comment.comment_text,
                    comment.reaction_count,
                    comment.commented_at,
                )

                if comment.external_comment_id:
                    cur.execute(
                        """
                        INSERT INTO fb_comments (
                            post_id,
                            page_id,
                            external_comment_id,
                            comment_url,
                            commenter_name,
                            comment_text,
                            reaction_count,
                            commented_at
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                        ON CONFLICT (page_id, external_comment_id) WHERE external_comment_id IS NOT NULL DO UPDATE SET
                            post_id = EXCLUDED.post_id,
                            comment_url = EXCLUDED.comment_url,
                            commenter_name = EXCLUDED.commenter_name,
                            comment_text = EXCLUDED.comment_text,
                            reaction_count = EXCLUDED.reaction_count,
                            commented_at = EXCLUDED.commented_at,
                            collected_at = now(),
                            updated_at = now()
                        """,
                        params,
                    )
                else:
                    cur.execute(
                        """
                        INSERT INTO fb_comments (
                            post_id,
                            page_id,
                            external_comment_id,
                            comment_url,
                            commenter_name,
                            comment_text,
                            reaction_count,
                            commented_at
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                        ON CONFLICT (post_id, comment_url) DO UPDATE SET
                            commenter_name = EXCLUDED.commenter_name,
                            comment_text = EXCLUDED.comment_text,
                            reaction_count = EXCLUDED.reaction_count,
                            commented_at = EXCLUDED.commented_at,
                            collected_at = now(),
                            updated_at = now()
                        """,
                        params,
                    )

                inserted_or_updated += 1

            cur.execute(
                """
                UPDATE fb_posts
                SET last_comments_collected_at = %s
                WHERE id = %s
                """,
                (datetime.utcnow(), post_id),
            )

        conn.commit()

    return inserted_or_updated


def mark_post_comments_collected(post_id: int) -> None:
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE fb_posts
                SET last_comments_collected_at = %s
                WHERE id = %s
                """,
                (datetime.utcnow(), post_id),
            )
        conn.commit()


def mark_page_collected(page_id: int) -> None:
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE monitored_pages
                SET last_collected_at = %s,
                    updated_at = now()
                WHERE id = %s
                """,
                (datetime.utcnow(), page_id),
            )
        conn.commit()

    logger.info("updated last_collected_at page_id=%s", page_id)
