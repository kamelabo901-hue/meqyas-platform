"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Compass,
  Crown,
  BookOpen,
  Gift,
  MapPin,
  Repeat,
  LineChart,
  Target,
} from "lucide-react";
import { getCurrentStudent, syncWithCloudServer } from "@/lib/platformStore";
import { StudentProfile } from "@/types/platform";
import { usePathname } from "next/navigation";

export default function Navbar() {
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    setStudent(getCurrentStudent());
    syncWithCloudServer().then(() => {
      setStudent(getCurrentStudent());
    });
  }, [pathname]);

  const mobileTabs = [
    { href: "/", label: "الامتحان", icon: Target },
    { href: "/summaries", label: "المذكرات", icon: BookOpen },
    { href: "/practice", label: "تدريب ذكي", icon: Repeat },
    { href: "/report", label: "تقريري", icon: LineChart },
    { href: "/rewards", label: "المكافآت", icon: Gift },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-3 sm:px-4 h-14 sm:h-16 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 group shrink-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg sm:text-xl font-black tracking-tight text-slate-900">
                  مِقياس
                </span>
                <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full border border-blue-200">
                  ٣ ثانوي
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden md:block">
                مش بتشرح.. بتقيس وتديك اللي بعده
              </p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-2">
            <Link
              href="/summaries"
              className="flex items-center gap-1.5 text-sm font-bold text-slate-700 hover:text-blue-600 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition"
            >
              <BookOpen className="w-4 h-4 text-amber-600" />
              <span>الفيديوهات والمذكرات</span>
            </Link>

            <Link
              href="/practice"
              className="flex items-center gap-1.5 text-sm font-bold text-slate-700 hover:text-blue-600 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition"
            >
              <Repeat className="w-4 h-4 text-blue-600" />
              <span>امتحانات ذكية</span>
            </Link>

            <Link
              href="/report"
              className="flex items-center gap-1.5 text-sm font-bold text-slate-700 hover:text-blue-600 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition"
            >
              <LineChart className="w-4 h-4 text-emerald-600" />
              <span>تقريري</span>
            </Link>

            <Link
              href="/rewards"
              className="flex items-center gap-1.5 text-sm font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1.5 rounded-lg transition"
            >
              <Gift className="w-4 h-4 text-indigo-600" />
              <span>المكافآت</span>
            </Link>
          </nav>

          {/* Right Action Pill (Clean on both Mobile & Desktop) */}
          <div className="flex items-center gap-2 shrink-0">
            {student?.isPremium ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 px-2.5 py-1 rounded-full">
                <Crown className="w-3.5 h-3.5" />
                <span>مشترك VIP</span>
              </span>
            ) : (
              <Link
                href="/subscribe"
                className="inline-flex items-center gap-1 text-xs font-extrabold bg-slate-900 text-white hover:bg-blue-700 px-3 py-1.5 rounded-full transition"
              >
                <Crown className="w-3.5 h-3.5 text-amber-400" />
                <span>اشترك VIP</span>
              </Link>
            )}

            {student && (
              <span className="hidden lg:inline-flex items-center gap-1 text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                {student.governorate}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Native-Style Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur border-t border-slate-200 px-1 py-1.5 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
        <div className="grid grid-cols-5 gap-0.5 max-w-md mx-auto">
          {mobileTabs.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center py-1 rounded-xl transition ${
                  active
                    ? "text-blue-600 bg-blue-50/80 font-black"
                    : "text-slate-500 font-bold"
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="text-[10px] leading-tight">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
