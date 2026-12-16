"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BarChart3, BookOpen, Crown, Flame, LogIn, RotateCcw, Trophy, UserCircle2, Volume2, VolumeX, Zap } from "lucide-react";
import AuthModal from "@/components/AuthModal";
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
import { getActiveMistakes } from "@/lib/mistakesStore";

export default function Navbar() {
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [latestAttemptId, setLatestAttemptId] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [kickedNotice, setKickedNotice] = useState(false);
  const [gami, setGami] = useState<GamificationState>({
    xp: 0,
    streakDays: 0,
    lastActiveDate: "",
    soundEnabled: true,
  });
  const pathname = usePathname();

  useEffect(() => {
    const refreshLocal = () => {
      setStudent(getCurrentStudent());
      setGami(getGamificationState());
      const myAtts = getMyAttempts();
      setLatestAttemptId(myAtts[0]?.id ?? null);
    };
    refreshLocal();
    syncWithCloudServer().then((res) => {
      if (res?.sessionKicked) {
        setKickedNotice(true);
      }
      setStudent(getCurrentStudent());
    });

    const onGamiUpdate = () => setGami(getGamificationState());
    const onAuthChange = () => refreshLocal();
    const onKicked = () => {
      setKickedNotice(true);
      refreshLocal();
    };
    window.addEventListener("meqyas-gami-update", onGamiUpdate);
    window.addEventListener("meqyas-auth-change", onAuthChange);
    window.addEventListener("meqyas-session-kicked", onKicked);
    return () => {
      window.removeEventListener("meqyas-gami-update", onGamiUpdate);
      window.removeEventListener("meqyas-auth-change", onAuthChange);
      window.removeEventListener("meqyas-session-kicked", onKicked);
    };
  }, [pathname]);

  const isOnExam = pathname.startsWith("/exam/");
  const isFocusedLesson = pathname.startsWith("/remedial/");

  // Honest trial banner: real remaining time, or real saved mistakes after expiry
  const [nowMs, setNowMs] = useState(0);
  const [trialBannerDismissed, setTrialBannerDismissed] = useState(false);
  useEffect(() => {
    setNowMs(Date.now());
    const t = setInterval(() => setNowMs(Date.now()), 60 * 1000);
    return () => clearInterval(t);
  }, []);
  const expMs = student?.vipExpiresAt ? new Date(student.vipExpiresAt).getTime() : 0;
  const remainingMs = nowMs > 0 ? expMs - nowMs : 0;
  const trialActive =
    nowMs > 0 &&
    Boolean(student?.trialUsed && student?.isPremium) &&
    remainingMs > 0 &&
    remainingMs <= 24 * 60 * 60 * 1000 + 60 * 1000;
  const trialExpired =
    nowMs > 0 &&
    Boolean(student?.trialUsed && !student?.isPremium) &&
    expMs > 0 &&
    remainingMs <= 0;
  const savedMistakesCount = trialExpired ? getActiveMistakes().length : 0;
  const showTrialBanner =
    (trialActive || trialExpired) &&
    !trialBannerDismissed &&
    !isOnExam &&
    !isFocusedLesson &&
    pathname !== "/subscribe";
  const remainingHours = Math.floor(remainingMs / 3600000);
  const remainingMinutes = Math.floor((remainingMs % 3600000) / 60000);

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80">
      <div className="max-w-4xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-2">
        <Link href="/" className="flex items-center gap-2 shrink-0 whitespace-nowrap">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand-mascot-sm.webp"
            alt="مِقياس"
            width={36}
            height={36}
            className="w-9 h-9 rounded-xl object-cover border-2 border-[#0b1628] shadow-sm shrink-0"
          />
          <span className="text-lg font-black tracking-tight text-slate-900">
            مِقياس
          </span>
        </Link>

        {/* Duolingo-style Streak + XP + Sound + Minimal Action */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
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
                href="/summaries"
                className={`hidden sm:inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-full transition whitespace-nowrap ${
                  pathname === "/summaries"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900 bg-slate-100"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>الملخصات</span>
              </Link>

              <Link
                href="/contest"
                className={`hidden sm:inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-full transition whitespace-nowrap ${
                  pathname === "/contest"
                    ? "bg-amber-400 text-slate-950"
                    : "text-amber-800 hover:bg-amber-100 bg-amber-50 border border-amber-200"
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>المسابقة</span>
              </Link>

              {!student?.isPremium && (
                <Link
                  href="/subscribe"
                  className={`inline-flex items-center gap-1 text-xs font-black px-2.5 py-1.5 rounded-full transition whitespace-nowrap ${
                    pathname === "/subscribe"
                      ? "bg-amber-400 text-slate-950"
                      : "bg-amber-100 text-amber-950 hover:bg-amber-200 border border-amber-300"
                  }`}
                >
                  <Crown className="w-3.5 h-3.5 text-amber-600" />
                  <span>VIP</span>
                </Link>
              )}

              {latestAttemptId && !pathname.startsWith("/results/") && (
                  <Link
                    href={`/results/${latestAttemptId}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 px-2.5 py-1.5 rounded-full transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">خطتي</span>
                  </Link>
                )}

              {student &&
              (student.phone ||
                (student.email && !student.email.endsWith("@meqyas.local"))) ? (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className={`inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-full transition ${
                    student.isPremium
                      ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                      : "bg-slate-900 text-white hover:bg-blue-700"
                  }`}
                >
                  {student.isPremium ? (
                    <Crown className="w-3.5 h-3.5" />
                  ) : (
                    <UserCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>{student.isPremium ? "حسابي VIP" : "حسابي"}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-black bg-slate-900 hover:bg-blue-700 text-white px-3 py-1.5 rounded-full transition"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>دخول</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {showTrialBanner && (
        <div
          className={`border-t px-4 py-2 text-center text-xs font-bold flex flex-wrap items-center justify-center gap-2 ${
            trialActive
              ? "bg-emerald-50 border-emerald-200 text-emerald-950"
              : "bg-amber-50 border-amber-200 text-amber-950"
          }`}
        >
          <span>
            {trialActive
              ? `باقي من تجربتك المجانية ${remainingHours} ساعة و ${remainingMinutes} دقيقة — استغلها في امتحانات الأبواب ودفتر أخطائك.`
              : savedMistakesCount > 5
              ? `انتهت تجربتك المجانية. عندك ${savedMistakesCount} خطأ محفوظ في دفترك، والمجاني بيفتح ٥ فقط.`
              : "انتهت تجربتك المجانية — تقدر تكمل بـ VIP بـ ٤٩ ج.م في الشهر أو تكمل بالمجاني."}
          </span>
          <Link href="/subscribe" className="underline font-black text-blue-700">
            {trialActive ? "شوف الباقات" : "اشترك للاستمرار"}
          </Link>
          <button
            type="button"
            onClick={() => setTrialBannerDismissed(true)}
            className="text-slate-500 font-black"
            aria-label="إخفاء"
          >
            ✕
          </button>
        </div>
      )}

      {kickedNotice && (
        <div className="bg-amber-50 border-t border-amber-200 px-4 py-2 text-center text-xs font-bold text-amber-950 flex flex-wrap items-center justify-center gap-2">
          <span>
            تم تسجيل خروجك تلقائياً لأن حسابك اتفتح على جهاز آخر — الحساب يعمل على
            جهاز واحد فقط في نفس الوقت.
          </span>
          <button
            type="button"
            onClick={() => {
              setKickedNotice(false);
              setAuthModalOpen(true);
            }}
            className="underline font-black text-blue-700"
          >
            دخول مرة أخرى
          </button>
        </div>
      )}
      </header>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        student={student}
        onAuthSuccess={() => {
          setStudent(getCurrentStudent());
          setKickedNotice(false);
        }}
      />
    </>
  );
}
