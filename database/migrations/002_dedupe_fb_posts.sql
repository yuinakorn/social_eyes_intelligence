DELETE FROM fb_posts
WHERE id IN (
    SELECT id
    FROM (
        SELECT
            id,
            ROW_NUMBER() OVER (
                PARTITION BY page_id, external_post_id
                ORDER BY collected_at DESC, id DESC
            ) AS row_num
        FROM fb_posts
        WHERE external_post_id IS NOT NULL
    ) duplicates
    WHERE duplicates.row_num > 1
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_fb_posts_page_external_post_id
ON fb_posts (page_id, external_post_id)
WHERE external_post_id IS NOT NULL;

