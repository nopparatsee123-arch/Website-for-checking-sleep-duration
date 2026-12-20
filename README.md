# SleepDuo — ระบบติดตามการนอนสำหรับ 2 คน

## รูปแบบการใช้งาน
- ใช้บัญชีกลางเพียงบัญชีเดียว
- หน้าเว็บกรอกชื่อบัญชีกลางและรหัสผ่าน โดยไม่ต้องกรอกอีเมล
- หลังเข้าสู่ระบบ เลือกโปรไฟล์ "ผม" หรือ "แมวอ้วง"
- ข้อมูลสองโปรไฟล์แยกกันและเปรียบเทียบใน Dashboard เดียวกัน
- ข้อมูลซิงก์ผ่าน Firebase Realtime Database
- Firebase Auth จดจำเซสชันบนอุปกรณ์เดิม

## ความปลอดภัยและข้อมูลเดิม
- Username/Password เก็บใน Firebase Secret Manager เท่านั้น ห้ามใส่ใน JavaScript หรือ GitHub
- Cloud Function ตรวจสอบข้อมูลรับรองฝั่งเซิร์ฟเวอร์แล้วออก Firebase Custom Token
- คง UID เดิม `4AYMcsB0slgjByIDVsoG9KgCcQf1` เพื่อให้ Realtime Database Rules เดิมยังเข้าถึงข้อมูลชุดเดิมได้
- ห้ามเปิดฐานข้อมูลเป็น public read/write
- ห้ามลบบัญชี Firebase Auth เดิมหรือเปลี่ยน UID ก่อนทดสอบระบบใหม่สำเร็จ

## ตั้งค่าและ Deploy (ต้องทำก่อนเปิดใช้หน้า Login ใหม่)
ต้องใช้ Firebase CLI และสิทธิ์เจ้าของโปรเจกต์

1. `firebase use sleepduo-fcf50`
2. ตั้งชื่อบัญชีกลางเป็น Secret:
   `firebase functions:secrets:set SLEEPDUO_USERNAME`
3. ตั้งรหัสผ่านเป็น Secret:
   `firebase functions:secrets:set SLEEPDUO_PASSWORD`
4. ติดตั้งและ Deploy:
   `cd functions && npm install && cd ..`
   `firebase deploy --only functions:loginWithUsername`
5. ตรวจสอบว่าบัญชีเดิมที่มี UID ข้างต้นยังอยู่ใน Firebase Authentication
6. ตรวจสอบ Realtime Database Rules ให้คงสิทธิ์ UID เดิม
7. ทดสอบล็อกอิน อ่าน/เขียนข้อมูล และเปิดจากอุปกรณ์ที่สองก่อนนำ branch นี้ขึ้นใช้งานจริง

Cloud Functions อาจต้องเปิดใช้ Billing (Blaze) ตามข้อกำหนดของ Firebase/Google Cloud

## Firebase Web App
- Project: `sleepduo-fcf50`
- Realtime Database: Singapore (`asia-southeast1`)
- Root path: `sleepDuoData`

Firebase Web API key เป็นค่าระบุโปรเจกต์ ไม่ใช่รหัสผ่าน ส่วนรหัสผ่านบัญชีต้องอยู่ใน Secret Manager เท่านั้น

## GitHub Pages
1. Deploy และทดสอบ Cloud Function ก่อน
2. ตรวจสอบ branch นี้ แล้วค่อย merge เข้า branch ที่ GitHub Pages ใช้งาน
3. Settings > Pages > Deploy from a branch > `main` > `/(root)`

## หมายเหตุ
- ไม่มีอีเมลในหน้าล็อกอิน แต่ Firebase ยังใช้ UID ภายในสำหรับสิทธิ์ข้อมูล
- การเปลี่ยนวิธีล็อกอินไม่ได้ย้ายหรือลบข้อมูล Realtime Database
- คะแนนการนอนเป็นตัวติดตามส่วนตัว ไม่ใช่การประเมินทางการแพทย์
