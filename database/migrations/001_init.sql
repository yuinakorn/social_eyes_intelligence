CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS monitored_pages (
    id BIGSERIAL PRIMARY KEY,
    page_name VARCHAR(255) NOT NULL,
    page_url TEXT NOT NULL,
    page_category VARCHAR(100),
    province VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    last_collected_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT now(),
    updated_at TIMESTAMP DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fb_posts (
    id BIGSERIAL PRIMARY KEY,
    page_id BIGINT REFERENCES monitored_pages(id),
    external_post_id VARCHAR(255),
    post_url TEXT NOT NULL,
    author_name VARCHAR(255),
    post_text TEXT,
    reaction_count INTEGER DEFAULT 0,
    comment_count INTEGER DEFAULT 0,
    share_count INTEGER DEFAULT 0,
    published_at TIMESTAMP,
    collected_at TIMESTAMP DEFAULT now(),
    raw_html TEXT,
    raw_json JSONB,
    content_hash VARCHAR(64),
    UNIQUE(post_url)
);

CREATE TABLE IF NOT EXISTS monitored_keywords (
    id BIGSERIAL PRIMARY KEY,
    keyword VARCHAR(255) NOT NULL,
    category VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mentions (
    id BIGSERIAL PRIMARY KEY,
    post_id BIGINT REFERENCES fb_posts(id) ON DELETE CASCADE,
    keyword_id BIGINT REFERENCES monitored_keywords(id),
    detected_text TEXT,
    detected_at TIMESTAMP DEFAULT now(),
    UNIQUE(post_id, keyword_id)
);

CREATE TABLE IF NOT EXISTS ai_analysis (
    id BIGSERIAL PRIMARY KEY,
    post_id BIGINT REFERENCES fb_posts(id) ON DELETE CASCADE,
    related BOOLEAN DEFAULT TRUE,
    summary TEXT,
    topic VARCHAR(255),
    sentiment VARCHAR(50),
    severity VARCHAR(50),
    recommended_action TEXT,
    model_name VARCHAR(100),
    analyzed_at TIMESTAMP DEFAULT now(),
    raw_response JSONB,
    UNIQUE(post_id)
);

CREATE TABLE IF NOT EXISTS alerts (
    id BIGSERIAL PRIMARY KEY,
    alert_type VARCHAR(100),
    severity VARCHAR(50),
    title TEXT,
    message TEXT,
    related_post_id BIGINT REFERENCES fb_posts(id),
    related_keyword_id BIGINT REFERENCES monitored_keywords(id),
    status VARCHAR(50) DEFAULT 'new',
    sent_line BOOLEAN DEFAULT FALSE,
    sent_email BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT now(),
    sent_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS daily_summaries (
    id BIGSERIAL PRIMARY KEY,
    summary_date DATE NOT NULL,
    total_posts INTEGER DEFAULT 0,
    total_mentions INTEGER DEFAULT 0,
    positive_count INTEGER DEFAULT 0,
    neutral_count INTEGER DEFAULT 0,
    negative_count INTEGER DEFAULT 0,
    critical_count INTEGER DEFAULT 0,
    executive_summary TEXT,
    raw_response JSONB,
    created_at TIMESTAMP DEFAULT now(),
    UNIQUE(summary_date)
);

CREATE TABLE IF NOT EXISTS post_embeddings (
    post_id BIGINT PRIMARY KEY REFERENCES fb_posts(id) ON DELETE CASCADE,
    embedding VECTOR(1536),
    created_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fb_posts_page_id ON fb_posts(page_id);
CREATE INDEX IF NOT EXISTS idx_fb_posts_published_at ON fb_posts(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_mentions_keyword_id ON mentions(keyword_id);
CREATE INDEX IF NOT EXISTS idx_ai_analysis_sentiment ON ai_analysis(sentiment);
CREATE INDEX IF NOT EXISTS idx_alerts_status_created_at ON alerts(status, created_at DESC);

