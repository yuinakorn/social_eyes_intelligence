# ROADMAP.md

# Social Listening Platform Roadmap

Version: MVP 1.0

Target Duration: 4 Weeks

Team Size: 1-3 Developers

---

# Product Goal

สร้างระบบ Social Listening สำหรับติดตาม Facebook Public Pages

ความสามารถหลัก

* ติดตามเพจที่กำหนด
* ดึงโพสต์อัตโนมัติ
* ตรวจจับ Keyword
* วิเคราะห์ด้วย AI
* แจ้งเตือนเหตุการณ์สำคัญ
* สรุปรายงานประจำวัน
* Dashboard สำหรับผู้บริหาร

---

# Development Strategy

หลักการสำคัญ

MVP First

ทำเฉพาะสิ่งที่ใช้งานจริงก่อน

ไม่ทำ

* TikTok
* X
* YouTube
* Influencer Detection
* Graph Analysis

ใน MVP

หมายเหตุอัปเดต requirement

* MVP รองรับการเก็บ Comments แล้ว
* จะเก็บ Comments แบบละเอียดเฉพาะโพสต์ที่ถูกตั้งสถานะเฝ้าระวัง
* การวิเคราะห์เชิงลึกระดับคอมเมนต์จะทำแบบค่อยเป็นค่อยไปใน Phase ถัดไป

---

# PHASE 0

## Project Initialization

Duration

1 Day

Status

Mandatory

---

## Deliverables

Repository Structure

```text
social-listening/
├── apps/web
├── services/collector
├── database
├── n8n
├── docs
├── docker-compose.yml
└── .env.example
```

---

## Tasks

### Create Repository

```bash
git init
```

---

### Setup Next.js

```bash
pnpm create next-app
```

---

### Setup PostgreSQL

```bash
docker compose up postgres
```

---

### Setup n8n

```bash
docker compose up n8n
```

---

### Setup Collector

```bash
python -m venv .venv
```

---

## Definition of Done

* Docker Compose Start ได้
* PostgreSQL Online
* n8n Online
* Next.js Online

---

# PHASE 1

## Data Collection

Duration

Week 1

Priority

P0

---

## Objective

ดึงโพสต์จาก Facebook Public Pages ได้

---

## Deliverables

### Database

สร้างตาราง

* monitored_pages
* fb_posts
* fb_comments

---

### Collector Service

สามารถ

* เปิดเพจ
* อ่านโพสต์
* เก็บลง Database
* เปิดโพสต์ที่ถูกเฝ้าระวังและดึง comments ล่าสุดได้

---

### Admin UI

หน้า

```text
/settings/pages
```

รองรับ

* Add Page
* Edit Page
* Disable Page
* Manual Collect Posts
* View Collected Posts
* Mark Post as Watch

---

## Tasks

### Database Migration

```sql
monitored_pages
fb_posts
```

---

### Playwright Setup

รองรับ

```text
Chromium
Headless Mode
```

---

### Parse Facebook Posts

เก็บ

```text
post_url
content
author
published_at
reaction_count
comment_count
share_count
```

---

### Parse Watched Post Comments

เก็บ

```text
comment_url
commenter_name
comment_text
commented_at
reaction_count
```

---

### Prevent Duplicates

ใช้

```text
post_url
```

เป็น Unique

และ

```text
page_id + external_post_id
page_id + external_comment_id
```

สำหรับข้อมูลที่มี external id

---

## Success Criteria

เพิ่มเพจได้

ระบบดึงโพสต์ได้

โพสต์ถูกบันทึกลงฐานข้อมูล

ผู้ใช้ตั้งโพสต์เป็นเฝ้าระวังได้

---

# PHASE 2

## Mention Detection

Duration

Week 2

Priority

P0

---

## Objective

ตรวจจับการกล่าวถึงหน่วยงาน

พร้อมรองรับโพสต์ที่ต้องติดตาม comments อย่างใกล้ชิด

---

## Deliverables

### Database

```sql
monitored_keywords
mentions
```

---

### Admin UI

```text
/settings/keywords
```

รองรับ

* Add Keyword
* Edit Keyword
* Disable Keyword

---

### Detection Engine

ตรวจจับ

```text
keyword in post_text
```

---

## Tasks

สร้าง

```text
keyword_detector.py
```

---

เมื่อพบ

```text
create mention
```

---

## Success Criteria

โพสต์ที่มี Keyword

ถูกสร้าง Mention อัตโนมัติ

---

# PHASE 2.5

## Watched Post Comment Monitoring

Duration

Week 2-3

Priority

P0

---

## Objective

เพิ่มความสามารถในการเฝ้าระวังโพสต์ที่มีความเสี่ยง และติดตาม comments ล่าสุดของโพสต์นั้นอย่างใกล้ชิด

---

## Deliverables

### Database

เพิ่ม

* watch status บน fb_posts
* fb_comments
* last_comments_collected_at บนโพสต์ที่เฝ้าระวัง

---

### Collector

รองรับ

* เปิดโพสต์ที่ถูกตั้ง Watch
* ดึง comments ล่าสุด
* เก็บแบบ incremental โดยไม่สร้างข้อมูลซ้ำ

---

### Dashboard

รองรับ

* เปิด/ปิดสถานะเฝ้าระวังรายโพสต์
* ดู comments ล่าสุดของโพสต์เฝ้าระวัง
* เห็นเวลาที่เก็บ comments ล่าสุด

---

## Success Criteria

โพสต์ถูกตั้งเป็นเฝ้าระวังได้

Collector เก็บ comments จากโพสต์เฝ้าระวังได้

ระบบไม่สร้าง comment ซ้ำ

---

# PHASE 3

## AI Analysis

Duration

Week 3

Priority

P0

---

## Objective

วิเคราะห์เนื้อหาด้วย AI

---

## Deliverables

### Database

```sql
ai_analysis
```

---

### n8n Workflow

Workflow

```text
AI Analysis
```

---

### Prompt

ผลลัพธ์

```json
{
  "related": true,
  "summary": "",
  "topic": "",
  "sentiment": "",
  "severity": ""
}
```

---

## Tasks

### Create AI Pipeline

n8n

```text
Schedule
→ Query Posts
→ OpenAI
→ Save Result
```

---

### Create Dashboard Metrics

แสดง

```text
Positive
Neutral
Negative
```

---

## Success Criteria

โพสต์ถูกวิเคราะห์อัตโนมัติ

ผลลัพธ์ถูกบันทึกลงฐานข้อมูล

---

# PHASE 4

## Dashboard

Duration

Week 4

Priority

P0

---

## Objective

สร้างหน้าจอสำหรับผู้บริหาร

---

## Deliverables

### Dashboard

หน้า

```text
/dashboard
```

---

### Cards

```text
Mentions Today
Positive
Neutral
Negative
Critical Alerts
```

---

### Charts

```text
Mention Trend
Sentiment Trend
```

---

### Tables

```text
Recent Mentions
Recent Alerts
```

---

## Tasks

### Build APIs

```text
/api/dashboard/overview
/api/dashboard/trends
```

---

### Build Charts

ใช้

```text
ApexCharts
```

---

## Success Criteria

ผู้บริหารเปิดดูสถานการณ์ได้

---

# PHASE 5

## Crisis Detection

Duration

Week 5

Priority

P1

---

## Objective

แจ้งเตือนเหตุการณ์ผิดปกติ

---

## Deliverables

### Database

```sql
alerts
```

---

### n8n Workflow

```text
Crisis Detection
```

---

### Rules

#### Rule 1

Mention Spike

```text
Today > 3x Average
```

---

#### Rule 2

Negative > 50%

```

---

#### Rule 3

Severity = Critical
```

---

## Notifications

ส่ง

* LINE
* Email

---

## Success Criteria

เกิด Alert ได้อัตโนมัติ

---

# PHASE 6

## Executive Summary

Duration

Week 6

Priority

P1

---

## Objective

สร้างรายงานสรุปรายวัน

---

## Deliverables

### Database

```sql
daily_summaries
```

---

### n8n Workflow

```text
Daily Summary
```

---

### Schedule

```text
06:00
```

ทุกวัน

---

### Output Example

```text
เมื่อวานพบการกล่าวถึงทั้งหมด 247 ครั้ง

ประเด็นหลัก

- น้ำท่วม
- PM2.5
- โรงพยาบาล

Negative 12%

Critical Alert 1 รายการ
```

---

## Success Criteria

รายงานส่งอัตโนมัติทุกเช้า

---

# PHASE 7

## Semantic Search

Duration

Future

Priority

P2

---

## Objective

ค้นหาด้วยความหมาย

---

## Deliverables

### pgvector

```sql
post_embeddings
```

---

### Similar Posts

ค้นหาโพสต์ที่มีเนื้อหาใกล้เคียง

---

### Topic Clustering

จัดกลุ่ม

```text
น้ำท่วม
PM2.5
โรงพยาบาล
โรคระบาด
```

---

# PHASE 8

## GIS Integration

Duration

Future

Priority

P2

---

## Objective

เชื่อมต่อข้อมูลเชิงพื้นที่

---

## Features

### Province Detection

```text
เชียงใหม่
เชียงราย
ลำปาง
```

---

### District Detection

```text
แม่สาย
เมืองเชียงใหม่
ฝาง
```

---

### Heatmap

แสดงพื้นที่ที่ถูกกล่าวถึงมากที่สุด

---

# MVP Release Criteria

ระบบถือว่า Release ได้เมื่อ

* เพิ่ม Page ได้
* เพิ่ม Keyword ได้
* ดึงโพสต์ได้
* ติดตาม comments ของโพสต์เฝ้าระวังได้
* ตรวจจับ Mention ได้
* วิเคราะห์ AI ได้
* แสดง Dashboard ได้
* แจ้งเตือนได้
* สรุปรายงานได้

---

# Version Plan

## v1.0

MVP

* Facebook Pages
* Watched Post Comments
* Mentions
* AI Analysis
* Dashboard

---

## v1.1

* Crisis Detection
* Daily Summary
* LINE Alerts
* Comment-Level AI

---

## v1.2

* pgvector
* Semantic Search
* Topic Clustering

---

## v2.0

* GIS Integration
* Heatmap
* Disaster Monitoring

---

# Technical Debt Backlog

หลัง MVP

* Redis Queue
* Background Workers
* Multi-tenant Support
* RBAC
* Audit Log
* SSO
* API Rate Limiting
* Data Retention Automation

```
```
