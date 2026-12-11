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
        <footer className="py-5 px-4 text-center text-xs text-slate-400">
          <a
            href="https://www.facebook.com/share/1CXRWAAxHg/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-bold text-slate-500 hover:text-blue-600 transition"
          >
            <span>تابع صفحة «مِقياس» الرسمية على فيسبوك</span>
            <span aria-hidden="true">↗</span>
          </a>
        </footer>
      </body>
    </html>
  );
}
