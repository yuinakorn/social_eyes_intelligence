ALTER TABLE fb_posts
ADD COLUMN IF NOT EXISTS watch_comments BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS last_comments_collected_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_fb_posts_watch_comments
ON fb_posts (watch_comments)
WHERE watch_comments = TRUE;

CREATE TABLE IF NOT EXISTS fb_comments (
    id BIGSERIAL PRIMARY KEY,
    post_id BIGINT NOT NULL REFERENCES fb_posts(id) ON DELETE CASCADE,
    page_id BIGINT NOT NULL REFERENCES monitored_pages(id) ON DELETE CASCADE,
    external_comment_id VARCHAR(255),
    comment_url TEXT NOT NULL,
    commenter_name VARCHAR(255),
    comment_text TEXT,
    reaction_count INTEGER DEFAULT 0,
    commented_at TIMESTAMP,
    collected_at TIMESTAMP DEFAULT now(),
    created_at TIMESTAMP DEFAULT now(),
    updated_at TIMESTAMP DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_fb_comments_page_external_comment_id
ON fb_comments (page_id, external_comment_id)
WHERE external_comment_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_fb_comments_post_url
ON fb_comments (post_id, comment_url);

CREATE INDEX IF NOT EXISTS idx_fb_comments_post_id
ON fb_comments (post_id);

CREATE INDEX IF NOT EXISTS idx_fb_comments_page_id
ON fb_comments (page_id);

CREATE INDEX IF NOT EXISTS idx_fb_comments_commented_at
ON fb_comments (commented_at DESC);
