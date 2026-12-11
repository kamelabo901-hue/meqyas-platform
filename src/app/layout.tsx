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
      <body className="font-sans antialiased min-h-screen flex flex-col bg-slate-50 text-slate-900 overflow-x-hidden">
        <Navbar />
        <main className="flex-1 pb-20 md:pb-0">{children}</main>
        <footer className="border-t border-slate-200 bg-white py-6 pb-24 md:pb-6 text-center text-xs text-slate-500">
          <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <p className="font-bold text-slate-700">
              مِقياس — منصة مش بتشرح، بتقيس وتوجهك للي بعده.
            </p>
            <p>الصف الثالث الثانوي • الفيزياء • الكيمياء • اللغة العربية</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
