# Unit Test Instructions: ใช้สัญญาของทีมเป็นหลัก

## Test framework

รอบนี้ไม่เพิ่ม test ใหม่ เพราะไม่มีโค้ดใหม่ที่ทำงานจริง (แก้แค่สัญญา ลบไฟล์ที่ซ้ำ และแก้ข้อความ error 1 จุด) จึงใช้การตรวจที่โปรเจกต์มีอยู่แล้วเพื่อยืนยันว่าการลบไฟล์และการแก้ข้อความไม่ทำให้โค้ดของทีมพัง

dependency ติดตั้งไว้แล้วใน `TonHet/node_modules` จากรอบก่อน

## คำสั่งรัน (รันจากรากของ repo)

1. ตรวจชนิดของโปรเจกต์ `TonHet/`:

   ```
   npm --prefix TonHet run typecheck
   ```

2. lint ไฟล์ที่แก้ในรอบนี้:

   ```
   npm --prefix TonHet run lint -- src/app/api/ai/health/route.ts
   ```

## สิ่งที่ตรวจ

- หลังลบ `TonHet/src/shared/` และ `TonHet/contracts/` แล้วไม่มี import ที่เสีย (คำสั่ง 1)
- `route.ts` ที่แก้ข้อความยังผ่าน type และ lint (คำสั่ง 1 และ 2)

## Coverage

แผนงาน poc ไม่มีเกณฑ์ coverage และรอบนี้ไม่วัด coverage

## ข้อมูลทดสอบ

ไม่ใช้ข้อมูลทดสอบ
