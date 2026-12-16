import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import Navbar from "@/components/Navbar";

// Prevent Vercel Preview deployments from polluting production Clarity/GA4/Meta analytics
const IS_PROD_DEPLOY =
  !process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production";
const GA_ID = IS_PROD_DEPLOY ? process.env.NEXT_PUBLIC_GA_ID || "" : "";
const CLARITY_ID = IS_PROD_DEPLOY
  ? process.env.NEXT_PUBLIC_CLARITY_ID || ""
  : "";
const META_PIXEL_ID = IS_PROD_DEPLOY
  ? process.env.NEXT_PUBLIC_META_PIXEL_ID || ""
  : "";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://meqyas-platform.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  manifest: "/manifest.json",
  title: "مِقياس | منصة مش بتشرح.. بتقيس",
  description:
    "تايه ومش عارف تبدأ منين؟ ٢٠ سؤال في ١٥ دقيقة يكشفولك أضعف ٣ دروس عندك وترتيبك الحقيقي في محافظتك (لطلاب ٣ ثانوي علمي علوم وعلمي رياضة).",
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
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=optional"
        />
      </head>
      <body className="font-sans antialiased min-h-screen flex flex-col bg-[#f7f8ef] text-slate-900 overflow-x-hidden">
        {GA_ID && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');`}
            </Script>
          </>
        )}
        {CLARITY_ID && (
          <Script id="clarity-init" strategy="afterInteractive">
            {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${CLARITY_ID}");`}
          </Script>
        )}
        {META_PIXEL_ID && (
          <Script id="meta-pixel-init" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${META_PIXEL_ID}');fbq('track','PageView');`}
          </Script>
        )}
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="py-6 px-4 border-t border-slate-200/80 bg-white/70 text-center text-xs text-slate-500">
          <div className="max-w-xl mx-auto space-y-2">
            <p className="font-extrabold text-slate-700">
              مِقياس ٣ ثانوي (دفعة ٢٠٢٧) — بإعداد وتطوير مجموعة من زملائكم الأطباء والمهندسين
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
                href="/summaries"
                className="text-slate-600 hover:text-indigo-700 hover:underline"
              >
                مكتبة الملخصات
              </a>
              <span className="text-slate-300">•</span>
              <a
                href="/subscribe"
                className="text-amber-700 hover:text-amber-900 hover:underline"
              >
                الاشتراك VIP
              </a>
              <span className="text-slate-300">•</span>
              <a
                href="/rewards"
                className="text-slate-600 hover:text-indigo-700 hover:underline"
              >
                المكافآت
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
