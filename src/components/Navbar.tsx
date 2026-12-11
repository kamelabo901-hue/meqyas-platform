"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Crown, RotateCcw } from "lucide-react";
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
          <div className="flex items-center gap-2.5" aria-label="مقياس">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand-mascot.jpg"
              alt="مِقياس"
              className="w-9 h-9 rounded-xl object-cover border-2 border-[#0b1628] shadow-sm"
            />
            <span className="text-lg font-black tracking-tight text-slate-900">
              مِقياس
            </span>
          </div>
        ) : (
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand-mascot.jpg"
              alt="مِقياس"
              className="w-9 h-9 rounded-xl object-cover border-2 border-[#0b1628] shadow-sm"
            />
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
