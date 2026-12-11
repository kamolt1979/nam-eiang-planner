# Planora — Minimalist Daily Planner & Nam Eiang Almanac

เว็บแอพ **Daily Planner สไตล์ Minimalist (Trello + GoodNotes)** พร้อมระบบบัญชีผู้ใช้, Executive Dashboard, Daily Records CRUD, Visual Template Studio และโมดูล **ปฏิทินน่ำเอี๊ยง 4 ศาสตร์** ครบฟังก์ชันในเมนู

## บัญชีทดลอง (Demo Account)
- **Username:** `demo`
- **Password:** `123456`
- หรือกด **"✨ สร้างบัญชีใหม่"** เพื่อสมัครบัญชีส่วนตัวและกรอกวันเกิดให้แอพคำนวณดิถี ราศี ลัคนา ให้อัตโนมัติ

## ฟีเจอร์หลัก
- **ระบบล็อกอิน & จัดการโปรไฟล์ผู้ใช้ (Account & Profile):**
  - เข้าสู่ระบบและสร้างบัญชีด้วย **Username + Password** (เข้ารหัส Salted SHA-256 ฝั่งไคลเอนต์ และแยกพื้นที่เก็บข้อมูล `localStorage` รายบัญชี)
  - หน้า **Manage Profile**: แก้ไขชื่อแสดงผล, อีเมล, Bio, ไอคอน/สี Avatar, วัน–เวลา–จังหวัดเกิด (คำนวณ **ดิถีปาจื่อ • ราศีนิรายนะ • ลัคนานิรายนะ** สดทันที), เปลี่ยนรหัสผ่าน, **Backup/Restore ทั้งบัญชีเป็น JSON** และลบบัญชี
- **Executive Dashboard:**
  - การ์ด KPI 4 ช่อง (งานวันนี้, อัตราสำเร็จ 7 วัน + Streak, Daily Records ทั้งหมด + รอบ Pomodoro, และสถานะน่ำเอี๊ยงวันนี้)
  - กราฟแท่งความสำเร็จ 7 วันล่าสุดพร้อมธีมวันน่ำเอี๊ยงและ Mood, สัดส่วนงานตามหมวด/Priority และทางลัดเปิด/แก้ไข Daily Records ล่าสุด
- **Daily Planner Records (Full CRUD):**
  - **Create / Read / Update / Delete** บันทึกแผนงานประจำวัน (หัวข้อโฟกัส, สถานะ, Mood, น้ำดื่ม, พลังงาน, Notes, Gratitude, Shutdown Checklist และจัดการ Task ภายในวันเดียวกันแบบซิงก์ตรงกับ Today's Planner)
  - ค้นหาตามคำและกรองตามสถานะวันหรือธีมวันน่ำเอี๊ยง
- **Today's Planner & Visual Template Studio:**
  - แถบ **Short Brief 3 วัน (เมื่อวาน • วันนี้ • พรุ่งนี้)** พร้อมปุ่มดึงงานค้างจากเมื่อวานเข้าวันนี้ในคลิกเดียว
  - **Visual Template Picker** เปลี่ยนทรงหน้ากระดาษได้จริงในคลิกเดียว (`Executive Bento`, `Trello Kanban` ลากข้าม 4 คอลัมน์, `GoodNotes Sheet` สมุด 2 หน้า, `Eisenhower 2×2`, `Balanced Habit`, `Astro-Work Hybrid` และ Custom Templates + Export/Import JSON)
  - **11 Built-in Widgets**, Pomodoro Focus Timer, Weekly Review Modal และส่งออก Timeblock เป็น `.ics`
- **Add-on Feature: ปฏิทินน่ำเอี๊ยง & 4 ศาสตร์ (ครบทุกฟังก์ชัน):**
  - แผ่นฉีกรายวันตัวเลขวันที่ขนาดใหญ่ + ปฏิทินแขวนรายเดือน (4 ธีมสีวัน: ธรรมดา, เสาร์–อาทิตย์, วันมงคล, วันไม่มงคล)
  - คำบรรยายสรุปประจำวัน 3 บรรทัดบนพื้นสีขาว, 12 วันจักรพรรดิ (`宜`/`忌`), ชงประจำวัน, ทิศมงคล, ยามมงคล, สีมงคล, แถบเลขนำโชค (`吉祥數字` + งวด 1/16)
  - ผสาน **ปาจื่อ 4 เสา + สิบเทพ**, **มหาทักษา 8 ทิศ** และ **เลข 7 ตัว 9 ฐาน**
- **ศูนย์แจ้งเตือนวันสำคัญ:**
  - ไทม์ไลน์ 30 วันข้างหน้า, ปุ่มกระดิ่ง `🔔` บน Topbar, แถบเตือน 48 ชม., Browser Notification และส่งออกไฟล์ `.ics` (RFC-5545 + VALARM)

## โครงสร้างโปรเจกต์ (Zero-Build Static Webapp)
```text
nam-eiang-planner/
├── index.html
├── css/
│   └── styles.css
├── js/
│   ├── astro-core.js           # ดาราศาสตร์, จันทรคติไทย-จีน, คำนวณดิถี/ราศี/ลัคนา
│   ├── auth-store.js           # ระบบบัญชี, Salted SHA-256, Session, Profile & Backup
│   ├── bazi-engine.js          # ปาจื่อ 4 เสา, เบญจธาตุ, สิบเทพ
│   ├── nam-eiang-engine.js     # 12 วันจักรพรรดิ, ชง, ทิศ, ยาม, สีมงคล, เลขนำโชค
│   ├── thaksa-and-79.js        # มหาทักษา, เลข 7 ตัว 9 ฐาน, สรุปประจำวัน 3 บรรทัด
│   ├── alerts-engine.js        # ศูนย์แจ้งเตือน 30 วัน, Browser Push, ส่งออก .ics
│   ├── planner-engine.js       # Unified Tasks, Daily Records CRUD, Dashboard Metrics, Templates
│   ├── planner-ui.js           # Bento / Kanban / GoodNotes Studio, 11 Widgets, Weekly Review
│   ├── dashboard-records-ui.js # Auth Gate, Dashboard, Daily Records CRUD & Profile Page UI
│   └── app.js                  # App Shell & Multi-View Controller
├── .nojekyll
└── README.md
```

## วิธีรันในเครื่อง
เปิดไฟล์ `index.html` ด้วยเบราว์เซอร์ได้ทันที หรือรันเซิร์ฟเวอร์จำลองด้วย Python:
```bash
python3 -m http.server 8080
```
จากนั้นเปิด `http://localhost:8080`
