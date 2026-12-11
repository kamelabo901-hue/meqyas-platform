"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Compass, Crown, RotateCcw } from "lucide-react";
import {
  getCurrentStudent,
  getMyAttempts,
  syncWithCloudServer,
} from "@/lib/platformStore";
import { StudentProfile } from "@/types/platform";
import { usePathname } from "next/navigation";

export default function Navbar() {
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [latestAttemptId, setLatestAttemptId] = useState<string | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    setStudent(getCurrentStudent());
    const myAtts = getMyAttempts();
    setLatestAttemptId(myAtts[0]?.id ?? null);
    syncWithCloudServer().then(() => {
      setStudent(getCurrentStudent());
    });
  }, [pathname]);

  const isOnExam = pathname.startsWith("/exam/");
  const isFocusedLesson = pathname.startsWith("/remedial/");

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80">
      <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
        {isOnExam ? (
          <div className="flex items-center gap-2" aria-label="مقياس">
            <div className="w-8 h-8 rounded-xl bg-[#58cc02] text-white flex items-center justify-center shadow-[0_3px_0_#46a302]">
              <Compass className="w-4 h-4" />
            </div>
            <span className="text-lg font-black tracking-tight text-slate-900">
              مِقياس
            </span>
          </div>
        ) : (
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#58cc02] text-white flex items-center justify-center shadow-[0_3px_0_#46a302]">
              <Compass className="w-4 h-4" />
            </div>
            <span className="text-lg font-black tracking-tight text-slate-900">
              مِقياس
            </span>
          </Link>
        )}

        {/* Zero distractions during exam; minimal contextual action otherwise */}
        {!isOnExam && !isFocusedLesson && (
          <div className="flex items-center gap-2">
            {latestAttemptId &&
              !pathname.startsWith("/results/") &&
              pathname !== "/" && (
                <Link
                  href={`/results/${latestAttemptId}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 px-3 py-1.5 rounded-full transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>خطتي</span>
                </Link>
              )}

            {student?.isPremium ? (
              <span className="inline-flex items-center gap-1 text-xs font-extrabold bg-amber-100 text-amber-900 px-3 py-1 rounded-full">
                <Crown className="w-3.5 h-3.5" />
                <span>VIP</span>
              </span>
            ) : null}
          </div>
        )}
      </div>
    </header>
  );
}
