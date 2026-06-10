# PRODUCT.md

# Social Listening Platform for Public Health & Disaster Monitoring

## Product Vision

สร้างแพลตฟอร์ม Social Listening สำหรับติดตามและวิเคราะห์การกล่าวถึงหน่วยงานสาธารณสุข โรงพยาบาล และเหตุการณ์ด้านภัยพิบัติจาก Facebook Public Pages แบบ Near Real-Time

ระบบต้องสามารถ

* ตรวจจับการกล่าวถึงหน่วยงาน
* วิเคราะห์ Sentiment
* วิเคราะห์ประเด็นที่ถูกพูดถึง
* เฝ้าระวังโพสต์ที่มีความเสี่ยงและติดตาม comments อย่างใกล้ชิด
* ตรวจจับ Crisis
* สรุปสถานการณ์ด้วย AI
* แจ้งเตือนผู้บริหาร

---

# Target Users

## Executive

ผู้บริหารระดับจังหวัด

ต้องการ

* ภาพรวมสถานการณ์
* ประเด็นที่ถูกพูดถึงมากที่สุด
* ความเสี่ยงเชิงภาพลักษณ์
* Crisis Alert

---

## Public Relations Team

ทีมประชาสัมพันธ์

ต้องการ

* ติดตามกระแสสังคม
* ติดตามข้อร้องเรียน
* ตรวจจับข่าวลือ
* ติดตามความคิดเห็นประชาชน
* ปักหมุดโพสต์ที่เป็นประเด็นและตาม comments ต่อเนื่อง

---

## Incident Command Team

ทีมรับมือเหตุฉุกเฉิน

ต้องการ

* ตรวจจับเหตุการณ์ผิดปกติ
* ตรวจจับกระแสด้านภัยพิบัติ
* วิเคราะห์ผลกระทบเชิงพื้นที่

---

# MVP Scope

รองรับเฉพาะ

* Facebook Public Pages

ไม่รองรับ

* Facebook Groups
* User Profiles
* Messenger
* TikTok
* X
* YouTube

---

# System Architecture

```text
Facebook Public Pages
           |
           v
Python Collector
(Playwright)
           |
           v
PostgreSQL
           |
           v
n8n Workflow Engine
           |
   +-------+--------+
   |                |
   v                v
AI Analysis     Alert Engine
   |
   v
Dashboard API
(Next.js)
   |
   v
Web Dashboard
```

---

# Key Features

## 1. Page Monitoring

ผู้ดูแลระบบสามารถเพิ่มเพจที่ต้องการติดตามได้

ตัวอย่าง

* สำนักงานสาธารณสุขจังหวัดเชียงใหม่
* โรงพยาบาลนครพิงค์
* จังหวัดเชียงใหม่
* ประชาสัมพันธ์จังหวัดเชียงใหม่
* CM108
* Chiang Mai News

---

## 2. Post Collection

ระบบดึงข้อมูลจาก Facebook Page อัตโนมัติ

ข้อมูลที่จัดเก็บ

* Post URL
* Post Content
* Author Name
* Published Time
* Reaction Count
* Comment Count
* Share Count

รอบการดึงข้อมูล

ทุก 15 นาที

---

## 2.1 Watched Post Comment Monitoring

ผู้ใช้สามารถตั้งโพสต์ที่มีความเสี่ยงหรือเป็นประเด็นให้เป็นสถานะเฝ้าระวังได้

เมื่อโพสต์ถูกตั้งเฝ้าระวัง ระบบจะ

* เก็บ comments ของโพสต์นั้นเพิ่มเติม
* วนเก็บ comments ถี่กว่าโพสต์ทั่วไป
* ช่วยให้ทีมงานเห็นว่าประเด็นกำลังลุกลามหรือคลี่คลาย

ข้อมูล comments ที่จัดเก็บใน MVP

* Comment URL
* Commenter Name
* Comment Text
* Commented Time
* Reaction Count

ข้อจำกัดของ MVP

* โฟกัสที่ top-level comments ก่อน
* ยังไม่วิเคราะห์ sentiment ราย comment ทุกอันใน Phase แรก

---

## 3. Keyword Monitoring

รองรับการกำหนด Keyword

ตัวอย่าง

* สสจ.เชียงใหม่
* สำนักงานสาธารณสุขจังหวัดเชียงใหม่
* โรงพยาบาลนครพิงค์
* น้ำท่วมเชียงใหม่
* น้ำท่วมเชียงราย
* PM2.5
* ไข้เลือดออก

เมื่อพบ Keyword

ระบบจะสร้าง Mention

ทั้งจากโพสต์ และเตรียมรองรับ comments ของโพสต์เฝ้าระวังในระยะถัดไป

---

## 4. AI Analysis

วิเคราะห์เฉพาะโพสต์ที่พบ Keyword

ผลลัพธ์

### Sentiment

* Positive
* Neutral
* Negative

### Severity

* Low
* Medium
* High
* Critical

### Topic

ตัวอย่าง

* น้ำท่วม
* โรงพยาบาล
* โรคระบาด
* สิ่งแวดล้อม
* ข้อร้องเรียน

### Summary

AI สรุปโพสต์เป็นภาษามนุษย์

---

## 5. Crisis Detection

ระบบตรวจจับเหตุการณ์ผิดปกติ

### Mention Spike

หากจำนวน Mention มากกว่าค่าเฉลี่ยย้อนหลัง 30 วัน

มากกว่า 3 เท่า

ให้แจ้งเตือน

---

### Negative Spike

หาก Negative Sentiment

มากกว่า 50%

ให้แจ้งเตือน

---

### Critical Topic

ตัวอย่าง

* เสียชีวิต
* โรงพยาบาลล่ม
* น้ำท่วมหนัก
* โรคระบาด
* ขาดแคลนยา

แจ้งเตือนทันที

---

## 6. Executive Summary

ทุกวันเวลา 06:00

AI สรุปรายงานอัตโนมัติ

ตัวอย่าง

* จำนวน Mention
* ประเด็นสำคัญ
* ความเห็นเชิงบวก
* ความเห็นเชิงลบ
* Crisis ที่เกิดขึ้น

---

## 7. Alert Center

แจ้งเตือนผ่าน

* LINE Messaging API
* Email

ระดับการแจ้งเตือน

---

# Operational Workflow

## Normal Monitoring

1. ผู้ดูแลเพิ่ม Facebook Page ที่ต้องการติดตาม
2. ระบบดึงโพสต์ใหม่ตามรอบ
3. ทีมงานเปิดดูโพสต์ที่เก็บได้จาก Dashboard

## Watch Mode

1. หากพบโพสต์ที่อาจมีประเด็น ผู้ใช้ติ๊กสถานะเฝ้าระวัง
2. ระบบจะเพิ่มความถี่ในการเก็บ comments ของโพสต์นั้น
3. ทีมงานใช้ comments ที่ไหลเข้ามาประเมินความเสี่ยงและแนวโน้ม

### High

แจ้งเตือนทีมประชาสัมพันธ์

### Critical

แจ้งเตือนผู้บริหารทันที

---

# Technical Stack

## Frontend

* Next.js 16
* TypeScript
* TailwindCSS
* shadcn/ui
* ApexCharts

---

## Backend

* PostgreSQL 17
* pgvector

---

## Workflow

* n8n

หน้าที่

* Scheduler
* AI Pipeline
* Daily Summary
* Alert Engine

---

## Collector

Python

Libraries

* Playwright
* BeautifulSoup4
* Psycopg2

หน้าที่

* ดึงข้อมูล Facebook
* Parse Content
* Save Database

---

## AI

Model Provider

* OpenAI
* Gemini
* Ollama (Optional)

Tasks

* Sentiment Analysis
* Topic Classification
* Summarization
* Crisis Detection

---

# Non Functional Requirements

## Capacity

รองรับ

* 100 Facebook Pages
* 100,000 Posts
* 1,000 New Posts/Day

---

## Availability

99%

---

## Data Retention

เก็บข้อมูลอย่างน้อย

365 วัน

---

## Audit

ทุกการแจ้งเตือนต้องมี Log

---

# Future Roadmap

## Phase 2

* Facebook Comment Analysis
* Comment Sentiment
* Influencer Detection
* Topic Clustering
* Semantic Search

---

## Phase 3

* TikTok
* YouTube
* X

---

## Phase 4

* GIS Integration
* Heatmap
* District-level Monitoring
* Disaster Intelligence Dashboard

---

# Success Metrics

* ตรวจพบ Mention ได้มากกว่า 95%
* แจ้งเตือน Crisis ภายใน 15 นาที
* สรุปรายงานอัตโนมัติทุกวัน
* ลดเวลาการติดตามข่าวสารของเจ้าหน้าที่มากกว่า 80%
* รองรับการขยายสู่ระบบเฝ้าระวังระดับจังหวัด

```
```
