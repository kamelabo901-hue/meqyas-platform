"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BarChart3, Crown, Flame, RotateCcw, Trophy, Volume2, VolumeX, Zap } from "lucide-react";
import {
  getCurrentStudent,
  getMyAttempts,
  syncWithCloudServer,
} from "@/lib/platformStore";
import {
  GamificationState,
  getGamificationState,
  toggleSoundEnabled,
} from "@/lib/gamification";
import { StudentProfile } from "@/types/platform";
import { usePathname } from "next/navigation";

export default function Navbar() {
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [latestAttemptId, setLatestAttemptId] = useState<string | null>(null);
  const [gami, setGami] = useState<GamificationState>({
    xp: 0,
    streakDays: 0,
    lastActiveDate: "",
    soundEnabled: true,
  });
  const pathname = usePathname();

  useEffect(() => {
    setStudent(getCurrentStudent());
    setGami(getGamificationState());
    const myAtts = getMyAttempts();
    setLatestAttemptId(myAtts[0]?.id ?? null);
    syncWithCloudServer().then(() => {
      setStudent(getCurrentStudent());
    });

    const onGamiUpdate = () => setGami(getGamificationState());
    window.addEventListener("meqyas-gami-update", onGamiUpdate);
    return () => window.removeEventListener("meqyas-gami-update", onGamiUpdate);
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

        {/* Duolingo-style Streak + XP + Sound + Minimal Action */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {gami.xp > 0 && (
            <div className="flex items-center gap-1.5">
              <span
                title="أيام الاستمرارية"
                className="inline-flex items-center gap-0.5 text-xs font-black text-orange-600 bg-orange-50 border border-orange-200 px-2 py-1 rounded-full"
              >
                <Flame className="w-3.5 h-3.5 fill-orange-500" />
                <span>{Math.max(1, gami.streakDays)}</span>
              </span>
              <span
                title="نقاط الخبرة XP"
                className="inline-flex items-center gap-0.5 text-xs font-black text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded-full"
              >
                <Zap className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                <span>{gami.xp}</span>
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              const enabled = toggleSoundEnabled();
              setGami((prev) => ({ ...prev, soundEnabled: enabled }));
            }}
            aria-label={gami.soundEnabled ? "كتم الصوت" : "تفعيل الصوت"}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
          >
            {gami.soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>

          {!isOnExam && !isFocusedLesson && (
            <>
              <Link
                href="/report"
                className={`inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-full transition ${
                  pathname === "/report"
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 hover:text-slate-900 bg-slate-100"
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>تقريري</span>
              </Link>

              <Link
                href="/contest"
                className={`hidden sm:inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-full transition ${
                  pathname === "/contest"
                    ? "bg-amber-400 text-slate-950"
                    : "text-amber-800 hover:bg-amber-100 bg-amber-50 border border-amber-200"
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>المسابقة</span>
              </Link>

              {latestAttemptId &&
                !pathname.startsWith("/results/") &&
                pathname !== "/" && (
                  <Link
                    href={`/results/${latestAttemptId}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 px-2.5 py-1.5 rounded-full transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">خطتي</span>
                  </Link>
                )}

              {student?.isPremium ? (
                <span className="inline-flex items-center gap-1 text-xs font-extrabold bg-amber-100 text-amber-900 px-2.5 py-1 rounded-full">
                  <Crown className="w-3.5 h-3.5" />
                  <span>VIP</span>
                </span>
              ) : null}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
