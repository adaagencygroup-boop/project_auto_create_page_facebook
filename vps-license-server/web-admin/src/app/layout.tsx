import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VPS License Admin — Facebook Automation System",
  description: "Bảng quản trị bản quyền và xác thực người dùng cho FB Automator",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" className="dark">
      <body className="bg-[#0b0f19] text-gray-100 antialiased selection:bg-blue-600 selection:text-white">
        {children}
      </body>
    </html>
  );
}
