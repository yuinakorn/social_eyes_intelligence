# ARCHITECTURE.md

# Facebook Social Listening Platform Architecture

## 1. Overview

ระบบนี้ออกแบบมาเพื่อทำ Social Listening จาก Facebook Public Pages โดยเน้นการติดตามประเด็นที่เกี่ยวข้องกับหน่วยงานสาธารณสุข โรงพยาบาล และสถานการณ์ภัยพิบัติ

ระบบใช้แนวคิด

* Python Collector สำหรับดึงข้อมูล Facebook
* PostgreSQL เป็นฐานข้อมูลหลัก
* n8n เป็น Workflow Engine
* AI สำหรับวิเคราะห์เนื้อหา
* Next.js เป็น Dashboard
* LINE / Email สำหรับแจ้งเตือน

---

## 2. High-Level Architecture

```text
Facebook Public Pages
        |
        v
Python Collector
Playwright / Parser
        |
        v
PostgreSQL
Raw Posts / Watched Comments / Mentions / Analysis
        |
        v
n8n Workflow Engine
Scheduler / AI Pipeline / Alert
        |
        +----------------------+
        |                      |
        v                      v
AI Provider              Notification
OpenAI / Gemini          LINE / Email
        |
        v
Next.js API
        |
        v
Dashboard
```

---

## 3. Component Responsibilities

## 3.1 Python Collector

หน้าที่

* เปิด Facebook Public Page
* Scroll เพื่อดึงโพสต์ล่าสุด
* Extract ข้อมูลโพสต์
* เปิดโพสต์ที่ถูกตั้งเฝ้าระวัง
* Extract ข้อมูล comments ล่าสุด
* Normalize ข้อมูล
* Save ลง PostgreSQL

ไม่ควรให้ Python ทำ

* วิเคราะห์ Sentiment
* ส่ง Alert
* สรุปรายงาน
* ทำ Dashboard Logic

---

## 3.2 PostgreSQL

ใช้เป็นแหล่งข้อมูลกลางของระบบ

เก็บข้อมูล

* รายชื่อเพจที่ติดตาม
* โพสต์ดิบ
* comments ของโพสต์เฝ้าระวัง
* Keyword
* Mention
* ผลวิเคราะห์จาก AI
* Alert Log
* Daily Summary

---

## 3.3 n8n

ทำหน้าที่เป็น Workflow Engine

ใช้สำหรับ

* ตั้ง Schedule
* เรียก Collector
* Query โพสต์ใหม่
* ส่งข้อความเข้า AI
* บันทึกผลวิเคราะห์
* ตรวจจับ Crisis
* ส่ง LINE / Email Alert
* สร้าง Daily Summary

n8n ไม่ควรใช้เป็นตัว Scrape Facebook โดยตรง เพราะ Playwright/Python ควบคุม DOM และ Debug ได้ดีกว่า

---

## 3.4 AI Provider

ใช้สำหรับ

* Sentiment Analysis
* Topic Classification
* Severity Detection
* Post Summary
* Recommended Action
* Daily Executive Summary

รองรับ

* OpenAI
* Gemini
* Ollama

---

## 3.5 Next.js Dashboard

ใช้สำหรับ

* แสดงภาพรวม Mentions
* แสดง Sentiment
* แสดง Top Keywords
* แสดง Top Pages
* แสดง Crisis Alert
* ค้นหาโพสต์ย้อนหลัง
* เปิด/ปิดสถานะเฝ้าระวังรายโพสต์
* ดู comments ล่าสุดของโพสต์เฝ้าระวัง
* จัดการ Keyword
* จัดการ Page ที่ติดตาม

---

# 4. Docker Services

```text
social-listening/
├── apps/
│   └── web/                  # Next.js Dashboard
├── services/
│   └── collector/            # Python Playwright Collector
├── n8n/
│   └── workflows/
├── database/
│   └── migrations/
├── docker-compose.yml
├── .env
├── PRODUCT.md
└── ARCHITECTURE.md
```

---

## 4.1 docker-compose.yml

```yaml
services:
  postgres:
    image: pgvector/pgvector:pg17
    container_name: social_postgres
    restart: unless-stopped
    environment:
      POSTGRES_DB: social_listening
      POSTGRES_USER: social_user
      POSTGRES_PASSWORD: social_password
    ports:
      - "5432:5432"
    volumes:
      - social_pgdata:/var/lib/postgresql/data
      - ./database/migrations:/docker-entrypoint-initdb.d

  n8n:
    image: n8nio/n8n:latest
    container_name: social_n8n
    restart: unless-stopped
    ports:
      - "5678:5678"
    environment:
      DB_TYPE: postgresdb
      DB_POSTGRESDB_HOST: postgres
      DB_POSTGRESDB_PORT: 5432
      DB_POSTGRESDB_DATABASE: social_listening
      DB_POSTGRESDB_USER: social_user
      DB_POSTGRESDB_PASSWORD: social_password
      N8N_ENCRYPTION_KEY: change_me
      TZ: Asia/Bangkok
    depends_on:
      - postgres
    volumes:
      - n8n_data:/home/node/.n8n

  collector:
    build:
      context: ./services/collector
    container_name: social_collector
    restart: unless-stopped
    environment:
      DATABASE_URL: postgresql://social_user:social_password@postgres:5432/social_listening
      TZ: Asia/Bangkok
    depends_on:
      - postgres

  web:
    build:
      context: ./apps/web
    container_name: social_web
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://social_user:social_password@postgres:5432/social_listening
      TZ: Asia/Bangkok
    depends_on:
      - postgres

volumes:
  social_pgdata:
  n8n_data:
```

---

# 5. Database Schema

## 5.1 monitored_pages

```sql
CREATE TABLE monitored_pages (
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
```

---

## 5.2 fb_posts

```sql
CREATE TABLE fb_posts (
    id BIGSERIAL PRIMARY KEY,

    page_id BIGINT REFERENCES monitored_pages(id),

    external_post_id VARCHAR(255),
    post_url TEXT NOT NULL,

    author_name VARCHAR(255),
    post_text TEXT,

    reaction_count INTEGER DEFAULT 0,
    comment_count INTEGER DEFAULT 0,
    share_count INTEGER DEFAULT 0,

    watch_comments BOOLEAN DEFAULT FALSE,
    last_comments_collected_at TIMESTAMP,

    published_at TIMESTAMP,
    collected_at TIMESTAMP DEFAULT now(),

    raw_html TEXT,
    raw_json JSONB,

    content_hash VARCHAR(64),

    UNIQUE(post_url)
);
```

---

## 5.3 fb_comments

```sql
CREATE TABLE fb_comments (
    id BIGSERIAL PRIMARY KEY,

    post_id BIGINT NOT NULL REFERENCES fb_posts(id) ON DELETE CASCADE,
    page_id BIGINT NOT NULL REFERENCES monitored_pages(id) ON DELETE CASCADE,

    external_comment_id VARCHAR(255),
    comment_url TEXT NOT NULL,
    commenter_name VARCHAR(255),
    comment_text TEXT,
    commented_at TIMESTAMP,
    reaction_count INTEGER DEFAULT 0,

    collected_at TIMESTAMP DEFAULT now(),
    created_at TIMESTAMP DEFAULT now(),
    updated_at TIMESTAMP DEFAULT now()
);
```

แนะนำให้มี partial unique index

```sql
CREATE UNIQUE INDEX uq_fb_comments_page_external_comment_id
ON fb_comments(page_id, external_comment_id)
WHERE external_comment_id IS NOT NULL;
```

---

## 5.4 monitored_keywords

```sql
CREATE TABLE monitored_keywords (
    id BIGSERIAL PRIMARY KEY,

    keyword VARCHAR(255) NOT NULL,
    category VARCHAR(100),

    is_active BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMP DEFAULT now()
);
```

---

## 5.5 mentions

```sql
CREATE TABLE mentions (
    id BIGSERIAL PRIMARY KEY,

    post_id BIGINT REFERENCES fb_posts(id) ON DELETE CASCADE,
    keyword_id BIGINT REFERENCES monitored_keywords(id),

    detected_text TEXT,
    detected_at TIMESTAMP DEFAULT now(),

    UNIQUE(post_id, keyword_id)
);
```

---

## 5.6 ai_analysis

```sql
CREATE TABLE ai_analysis (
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
```

---

## 5.7 alerts

```sql
CREATE TABLE alerts (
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
```

---

## 5.8 daily_summaries

```sql
CREATE TABLE daily_summaries (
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
```

---

## 5.9 post_embeddings

ใช้ใน Phase 2

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE post_embeddings (
    post_id BIGINT PRIMARY KEY REFERENCES fb_posts(id) ON DELETE CASCADE,
    embedding VECTOR(1536),
    created_at TIMESTAMP DEFAULT now()
);
```

---

# 6. Indexes

```sql
CREATE INDEX idx_fb_posts_page_id ON fb_posts(page_id);
CREATE INDEX idx_fb_posts_published_at ON fb_posts(published_at);
CREATE INDEX idx_fb_posts_collected_at ON fb_posts(collected_at);
CREATE INDEX idx_fb_posts_content_hash ON fb_posts(content_hash);
CREATE INDEX idx_fb_posts_watch_comments ON fb_posts(watch_comments);

CREATE INDEX idx_fb_comments_post_id ON fb_comments(post_id);
CREATE INDEX idx_fb_comments_page_id ON fb_comments(page_id);
CREATE INDEX idx_fb_comments_commented_at ON fb_comments(commented_at);

CREATE INDEX idx_mentions_post_id ON mentions(post_id);
CREATE INDEX idx_mentions_keyword_id ON mentions(keyword_id);
CREATE INDEX idx_mentions_detected_at ON mentions(detected_at);

CREATE INDEX idx_ai_analysis_sentiment ON ai_analysis(sentiment);
CREATE INDEX idx_ai_analysis_severity ON ai_analysis(severity);
CREATE INDEX idx_ai_analysis_topic ON ai_analysis(topic);

CREATE INDEX idx_alerts_status ON alerts(status);
CREATE INDEX idx_alerts_severity ON alerts(severity);
CREATE INDEX idx_alerts_created_at ON alerts(created_at);
```

---

# 7. Data Flow

## 7.1 Collection Flow

```text
n8n Schedule Trigger
        |
        v
Execute Collector
        |
        v
Collector reads active monitored_pages
        |
        v
Open Facebook Page
        |
        v
Extract latest posts
        |
        v
Save fb_posts
        |
        v
Detect keywords
        |
        v
Create mentions
```

---

## 7.2 AI Analysis Flow

```text
n8n Schedule Trigger
        |
        v
Query posts with mentions
and no ai_analysis
        |
        v
Loop each post
        |
        v
Send to AI
        |
        v
Parse JSON Response
        |
        v
Insert ai_analysis
        |
        v
If severity high/critical
create alert
```

---

## 7.3 Watched Comment Flow

```text
Collector queries fb_posts
where watch_comments = true
        |
        v
Open Facebook Post URL
        |
        v
Expand visible comments
        |
        v
Parse latest top-level comments
        |
        v
Save fb_comments
        |
        v
Update fb_posts.last_comments_collected_at
```

---

## 7.4 Alert Flow

```text
n8n Schedule Trigger
        |
        v
Query alerts where status = new
        |
        v
IF severity = high
send to PR team
        |
        v
IF severity = critical
send to Executive group
        |
        v
Update alert status = sent
```

---

## 7.5 Daily Summary Flow

```text
Every day 06:00
        |
        v
Query yesterday data
        |
        v
Aggregate mentions / sentiment / severity
        |
        v
Send aggregate context to AI
        |
        v
Generate executive summary
        |
        v
Save daily_summaries
        |
        v
Send LINE / Email
```

---

# 8. n8n Workflows

## Workflow 1: Facebook Collector

Trigger

```text
Every 15 minutes
```

Steps

```text
Schedule Trigger
  -> Execute Command: python /app/scrape_pages.py
  -> PostgreSQL: update collection logs
```

Watched comments สามารถแยกเป็นอีก workflow ได้

```text
Every 5 minutes
  -> Execute Command: python /app/collect_watched_comments.py
```

---

## Workflow 2: AI Analysis

Trigger

```text
Every 10 minutes
```

SQL

```sql
SELECT 
    p.id,
    p.post_text,
    p.post_url,
    mp.page_name,
    array_agg(k.keyword) AS keywords
FROM fb_posts p
JOIN mentions m ON m.post_id = p.id
JOIN monitored_keywords k ON k.id = m.keyword_id
JOIN monitored_pages mp ON mp.id = p.page_id
LEFT JOIN ai_analysis a ON a.post_id = p.id
WHERE a.id IS NULL
GROUP BY p.id, mp.page_name
ORDER BY p.collected_at ASC
LIMIT 50;
```

AI Prompt

```text
คุณคือระบบ Social Listening สำหรับหน่วยงานสาธารณสุข

วิเคราะห์โพสต์ Facebook ต่อไปนี้

Page:
{{page_name}}

Keywords:
{{keywords}}

Post:
{{post_text}}

ตอบเป็น JSON เท่านั้น

{
  "related": true,
  "summary": "",
  "topic": "",
  "sentiment": "positive|neutral|negative",
  "severity": "low|medium|high|critical",
  "recommended_action": ""
}
```

---

## Workflow 3: Crisis Detection

Trigger

```text
Every 15 minutes
```

Rules

```text
1. severity = critical
2. sentiment = negative AND severity = high
3. mention spike > 3x average
4. critical keyword found
```

Critical Keywords

```text
เสียชีวิต
ร้องเรียน
โรงพยาบาลล่ม
ระบบล่ม
น้ำท่วมหนัก
ขาดแคลนยา
โรคระบาด
ติดเชื้อ
อุบัติเหตุใหญ่
```

---

## Workflow 4: Daily Executive Summary

Trigger

```text
Every day at 06:00
```

Output Example

```text
เมื่อวานพบการกล่าวถึงทั้งหมด 247 ครั้ง เพิ่มขึ้น 35% จากค่าเฉลี่ย 7 วันย้อนหลัง ประเด็นหลักคือ PM2.5 น้ำท่วม และการให้บริการโรงพยาบาล มีความเห็นเชิงลบ 14% และพบ Alert ระดับ Critical 1 รายการ
```

---

# 9. Collector Service Design

## 9.1 Folder Structure

```text
services/collector/
├── Dockerfile
├── requirements.txt
├── scrape_pages.py
├── db.py
├── parser.py
├── keyword_detector.py
└── config.py
```

---

## 9.2 requirements.txt

```txt
playwright
beautifulsoup4
psycopg2-binary
python-dotenv
```

---

## 9.3 Collector Logic

```python
def main():
    pages = get_active_pages()

    for page in pages:
        html = fetch_page_html(page.page_url)
        posts = parse_posts(html)

        for post in posts:
            post_id = upsert_post(post)
            detect_and_create_mentions(post_id, post.text)

        update_last_collected_at(page.id)
```

สำหรับ watched posts จะมีรอบงานอีกชุดหนึ่งเพื่อเก็บ comments ล่าสุดโดยไม่ต้องไล่ scrape ทุกโพสต์ในระบบ

---

# 10. Next.js Dashboard Pages

```text
/
├── dashboard
├── mentions
├── posts
├── alerts
├── summaries
├── settings/pages
└── settings/keywords
```

---

## 10.1 Dashboard Metrics

```text
Mentions Today
Negative Mentions
Critical Alerts
Top Keywords
Top Pages
Sentiment Trend
Mention Trend
```

---

## 10.2 Alerts Page

Fields

```text
Time
Severity
Title
Message
Related Post
Status
Action
```

---

## 10.3 Settings Pages

Page Management

```text
Add Page
Edit Page
Enable / Disable Page
Set Category
```

Keyword Management

```text
Add Keyword
Edit Keyword
Enable / Disable Keyword
Set Category
```

---

# 11. API Endpoints

## Dashboard

```text
GET /api/dashboard/overview
GET /api/dashboard/trends
GET /api/dashboard/top-keywords
GET /api/dashboard/top-pages
```

## Posts

```text
GET /api/posts
GET /api/posts/:id
```

## Mentions

```text
GET /api/mentions
```

## Alerts

```text
GET /api/alerts
PATCH /api/alerts/:id/status
```

## Settings

```text
GET /api/settings/pages
POST /api/settings/pages
PATCH /api/settings/pages/:id

GET /api/settings/keywords
POST /api/settings/keywords
PATCH /api/settings/keywords/:id
```

---

# 12. Environment Variables

```env
DATABASE_URL=postgresql://social_user:social_password@postgres:5432/social_listening

OPENAI_API_KEY=
GEMINI_API_KEY=

LINE_CHANNEL_ACCESS_TOKEN=
LINE_GROUP_ID=

N8N_ENCRYPTION_KEY=change_me

TZ=Asia/Bangkok
```

---

# 13. Security Notes

## 13.1 Facebook Collection

ระบบควรดึงเฉพาะ Public Pages เท่านั้น

ไม่ควรดึง

* Private Group
* Profile ส่วนตัว
* Messenger
* ข้อมูลที่ต้อง Login
* ข้อมูลส่วนบุคคลที่ไม่เกี่ยวกับภารกิจ

---

## 13.2 Data Protection

ควรมี

* Role-based Access Control
* Audit Log
* Data Retention Policy
* Masking ข้อมูลที่ไม่จำเป็น
* จำกัดสิทธิ์การ Export

---

## 13.3 PDPA Considerations

เก็บเท่าที่จำเป็น

ควรเก็บเพื่อวัตถุประสงค์

* เฝ้าระวังสถานการณ์
* ติดตามภาพลักษณ์องค์กร
* รับมือข้อร้องเรียน
* สนับสนุนการสื่อสารความเสี่ยง

ไม่ควรใช้เพื่อ

* ระบุตัวตนบุคคลทั่วไป
* ติดตามพฤติกรรมรายบุคคล
* จัดทำ Blacklist ประชาชน

---

# 14. Scalability Plan

## MVP

```text
100 Pages
100,000 Posts
1,000 New Posts / Day
```

## Scale Step 1

เพิ่ม Redis Queue

```text
Collector -> Redis -> Worker -> PostgreSQL
```

## Scale Step 2

แยก AI Worker

```text
PostgreSQL -> AI Worker -> ai_analysis
```

## Scale Step 3

เพิ่ม pgvector

```text
Semantic Search
Topic Clustering
Similar Post Detection
```

---

# 15. Development Roadmap

## Sprint 1

* Setup Docker Compose
* Setup PostgreSQL Schema
* Setup monitored_pages
* Setup monitored_keywords
* Create Python Collector MVP

## Sprint 2

* Save fb_posts
* Detect keywords
* Create mentions
* Build n8n Collector Workflow

## Sprint 3

* Build AI Analysis Workflow
* Save ai_analysis
* Build Crisis Detection Workflow

## Sprint 4

* Build Next.js Dashboard
* Build Alerts Page
* Build Settings Page

## Sprint 5

* Daily Executive Summary
* LINE Alert
* Basic Auth / RBAC

---

# 16. Definition of Done

ระบบ MVP ถือว่าเสร็จเมื่อ

* เพิ่ม Facebook Page ได้
* เพิ่ม Keyword ได้
* ดึงโพสต์จาก Public Page ได้
* ตรวจจับ Mention ได้
* วิเคราะห์ AI ได้
* แจ้งเตือน Alert ได้
* มี Dashboard ดูภาพรวมได้
* มี Daily Summary ส่งทุกเช้าได้

```
```
