import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/common/Alert";

export const metadata: Metadata = {
  title: "FB Page Automator Desktop Client",
  description: "Phần mềm tự động hóa tạo Page & quản trị Facebook",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" className="dark" suppressHydrationWarning>
      <body className="bg-[#0d1117] text-[#f0f6fc] antialiased" suppressHydrationWarning>
        <ToastProvider>
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
