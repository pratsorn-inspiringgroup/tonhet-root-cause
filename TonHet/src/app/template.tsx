// สร้างใหม่ทุกครั้งที่เปลี่ยนหน้า: เนื้อหาเลื่อนขึ้นและค่อยๆ ปรากฏ (ปิดเมื่อผู้ใช้ตั้งลดการเคลื่อนไหว)
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
