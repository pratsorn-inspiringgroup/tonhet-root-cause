// สคริปต์สั้นที่ต้องรันก่อนวาดหน้า (ตามคู่มือ Next.js "Preventing flash before hydration")
// ฝั่ง server เป็น text/javascript ฝั่ง client เป็น text/plain เพื่อไม่ให้ React เตือนเรื่อง <script>
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
