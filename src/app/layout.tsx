import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";

export const metadata: Metadata = {
  title: "مِقياس | منصة مش بتشرح.. بتقيس",
  description:
    "اعرف مستواك الحقيقي وترتيبك في محافظتك في ١٥ دقيقة، واكتشف الـ ٣ دروس اللي بتخسر فيهم درجات في الثانوية العامة.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap"
        />
      </head>
      <body className="font-sans antialiased min-h-screen flex flex-col bg-[#f7f8ef] text-slate-900 overflow-x-hidden">
        <Navbar />
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
