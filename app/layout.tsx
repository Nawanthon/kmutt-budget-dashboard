import { Kanit } from "next/font/google";
import "./globals.css";

// ตั้งค่าฟอนต์ Kanit รองรับภาษาไทย
const kanit = Kanit({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["thai", "latin"],
  display: "swap",
});

export const metadata = {
  title: "KMUTT Budget Dashboard",
  description: "ระบบติดตามงบประมาณกิจกรรมนักศึกษา",
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body className={kanit.className}>{children}</body>
    </html>
  );
}