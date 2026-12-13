import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";

export const metadata: Metadata = {
  title: "مِقياس | منصة مش بتشرح.. بتقيس",
  description:
    "تايه ومش عارف تبدأ منين؟ ٢٠ سؤال في ١٥ دقيقة يكشفولك أضعف ٣ دروس عندك وترتيبك الحقيقي في محافظتك.",
  icons: {
    icon: "/brand-mascot.jpg",
    apple: "/brand-mascot.jpg",
  },
  openGraph: {
    title: "مِقياس | اعرف مستواك الحقيقي وترتيبك في محافظتك في ١٥ دقيقة",
    description:
      "منصة مش بتشرح.. بتقيس! امتحن ٢٠ سؤال مجاناً واكتشف أضعف ٣ دروس عندك في الفيزياء والكيمياء والعربي والإنجليزي.",
    images: [
      {
        url: "/brand-mascot.jpg",
        width: 1024,
        height: 1024,
        alt: "منصة مِقياس للثانوية العامة",
      },
    ],
    type: "website",
    locale: "ar_EG",
  },
  twitter: {
    card: "summary_large_image",
    title: "مِقياس | منصة مش بتشرح.. بتقيس",
    description: "٢٠ سؤال في ١٥ دقيقة يكشفولك أضعف ٣ دروس وترتيبك في محافظتك.",
    images: ["/brand-mascot.jpg"],
  },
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
        <footer className="py-6 px-4 border-t border-slate-200/80 bg-white/70 text-center text-xs text-slate-500">
          <div className="max-w-xl mx-auto space-y-2">
            <p className="font-extrabold text-slate-700">
              مِقياس ٣ ثانوي (دفعة ٢٠٢٧) — بإدارة م. محمد كامل
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 font-bold">
              <a
                href="https://wa.me/201033667940?text=%D8%A7%D9%84%D8%B3%D9%84%D8%A7%D9%85%20%D8%B9%D9%84%D9%8A%D9%83%D9%85%D8%8C%20%D9%85%D8%AD%D8%AA%D8%A7%D8%AC%20%D9%85%D8%B3%D8%A7%D8%B9%D8%AF%D8%A9%20%D9%81%D9%8A%20%D9%85%D9%86%D8%B5%D8%A9%20%D9%85%D9%90%D9%82%D9%8A%D8%A7%D8%B3"
                target="_blank"
                rel="noreferrer"
                className="text-emerald-700 hover:underline"
              >
                دعم واتساب مباشر: 01033667940 ↗
              </a>
              <span className="text-slate-300">•</span>
              <a
                href="/terms"
                className="text-slate-600 hover:text-blue-700 hover:underline"
              >
                سياسة الاسترداد والخصوصية
              </a>
              <span className="text-slate-300">•</span>
              <a
                href="https://www.facebook.com/share/1CXRWAAxHg/"
                target="_blank"
                rel="noreferrer"
                className="text-blue-700 hover:underline"
              >
                صفحة «مِقياس» على فيسبوك ↗
              </a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
