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

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-black tracking-tight text-slate-900">
                مِقياس
              </span>
              <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full border border-blue-200">
                ٣ ثانوي
              </span>
            </div>
            <p className="text-[11px] text-slate-500 hidden sm:block">
              مش بتشرح.. بتقيس وتديك اللي بعده
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-2.5">
          <Link
            href="/practice"
            className="flex items-center gap-1 text-xs sm:text-sm font-bold text-slate-700 hover:text-blue-600 px-2 py-1.5 rounded-lg hover:bg-slate-100 transition"
          >
            <Repeat className="w-4 h-4 text-blue-600" />
            <span className="hidden sm:inline">امتحانات ذكية</span>
          </Link>

          <Link
            href="/summaries"
            className="flex items-center gap-1 text-xs sm:text-sm font-bold text-slate-700 hover:text-blue-600 px-2 py-1.5 rounded-lg hover:bg-slate-100 transition"
          >
            <BookOpen className="w-4 h-4 text-amber-600" />
            <span>الملخصات</span>
          </Link>

          <Link
            href="/report"
            className="flex items-center gap-1 text-xs sm:text-sm font-bold text-slate-700 hover:text-blue-600 px-2 py-1.5 rounded-lg hover:bg-slate-100 transition"
          >
            <LineChart className="w-4 h-4 text-emerald-600" />
            <span className="hidden md:inline">تقريري</span>
          </Link>

          <Link
            href="/rewards"
            className="flex items-center gap-1 text-xs sm:text-sm font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1.5 rounded-lg transition"
          >
            <Gift className="w-4 h-4 text-indigo-600" />
            <span>المكافآت</span>
          </Link>

          {student?.isPremium ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 px-2.5 py-1 rounded-full">
              <Crown className="w-3.5 h-3.5" />
              مشترك VIP
            </span>
          ) : (
            <Link
              href="/subscribe"
              className="inline-flex items-center gap-1 text-xs font-bold bg-slate-900 text-white hover:bg-blue-700 px-3 py-1.5 rounded-full transition"
            >
              <Crown className="w-3.5 h-3.5 text-amber-400" />
              <span>الباقة الكاملة</span>
            </Link>
          )}

          {student && (
            <span className="hidden md:inline-flex items-center gap-1 text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              {student.governorate}
            </span>
          )}
        </nav>
      </div>
    </header>
  );
}
