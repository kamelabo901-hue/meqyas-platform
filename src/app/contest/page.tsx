"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Crown,
  Lock,
  MessageCircle,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { CONTEST_CONFIG } from "@/config/contestConfig";
import { EGYPT_GOVERNORATES } from "@/data/egyptGovernorates";
import { SUBJECTS_META } from "@/data/subjectsMeta";
import {
  getAllQuestions,
  getCurrentStudent,
} from "@/lib/platformStore";
import {
  isValidEgyptianMobile,
  normalizeEgyptianPhone,
} from "@/lib/phoneUtils";
import { Question, StreamType } from "@/types/platform";
import BidiText from "@/components/BidiText";

interface ContestRegistration {
  contestId: string;
  fullName: string;
  phone: string;
  stream: StreamType;
  governorate: string;
  registeredAt: string;
}

interface ContestSubmission {
  contestId: string;
  phone: string;
  fullName: string;
  stream: StreamType;
  score: number;
  total: number;
  elapsedSeconds: number;
  tabSwitches: number;
  submittedAt: string;
}

interface ShuffledContestQuestion {
  id: string;
  text: string;
  options: string[];
  correctIndex: number;
}

const REG_KEY = "meqyas_contest_regs_v1";
const SUB_KEY = "meqyas_contest_subs_v1";

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, val: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore
  }
}

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildShuffledContestQuestions(
  stream: StreamType,
  count: number
): ShuffledContestQuestion[] {
  const allowedSubjects = new Set(
    SUBJECTS_META.filter(
      (s) => s.available && s.streams.includes(stream)
    ).map((s) => s.id)
  );
  const pool: Question[] = getAllQuestions().filter((q) =>
    allowedSubjects.has(q.subjectId)
  );
  return shuffleArr(pool)
    .slice(0, count)
    .map((q) => {
      const indexed = q.options.map((text, idx) => ({
        text,
        isCorrect: idx === q.correctIndex,
      }));
      const shuffledOpts = shuffleArr(indexed);
      return {
        id: q.id,
        text: q.text,
        options: shuffledOpts.map((o) => o.text),
        correctIndex: shuffledOpts.findIndex((o) => o.isCorrect),
      };
    });
}

function downloadContestIcs() {
  const start = new Date(CONTEST_CONFIG.dateISO);
  const end = new Date(
    start.getTime() + CONTEST_CONFIG.durationMinutes * 60 * 1000
  );
  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Meqyas//Contest//AR",
    "BEGIN:VEVENT",
    `UID:${CONTEST_CONFIG.id}@meqyas.app`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${CONTEST_CONFIG.title}`,
    "DESCRIPTION:مسابقة مِقياس الشهرية لطلاب الصف الثالث الثانوي — جوائز كاش وVIP.",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${CONTEST_CONFIG.id}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function ContestPage() {
  const [countdown, setCountdown] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  } | null>(null);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [stream, setStream] = useState<StreamType>("science_bio");
  const [governorate, setGovernorate] = useState("القاهرة");
  const [isPremium, setIsPremium] = useState(false);
  const [refCode, setRefCode] = useState("");
  const [regError, setRegError] = useState("");
  const [myReg, setMyReg] = useState<ContestRegistration | null>(null);
  const [mySubmission, setMySubmission] = useState<ContestSubmission | null>(
    null
  );
  const [realRegisteredCount, setRealRegisteredCount] = useState(0);

  // Live Contest Exam Runner State
  const [inExam, setInExam] = useState(false);
  const [examQuestions, setExamQuestions] = useState<ShuffledContestQuestion[]>(
    []
  );
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(
    CONTEST_CONFIG.durationMinutes * 60
  );
  const [tabSwitches, setTabSwitches] = useState(0);
  const examStartRef = useRef<number>(0);

  useEffect(() => {
    const updateClock = () => {
      const diff = Math.max(
        0,
        new Date(CONTEST_CONFIG.dateISO).getTime() - Date.now()
      );
      const sec = Math.floor(diff / 1000);
      setCountdown({
        days: Math.floor(sec / 86400),
        hours: Math.floor((sec % 86400) / 3600),
        minutes: Math.floor((sec % 3600) / 60),
        seconds: sec % 60,
      });
    };
    updateClock();
    const t = setInterval(updateClock, 1000);

    const stu = getCurrentStudent();
    fetch("/api/public/sync", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (typeof d?.contestRegisteredCount === "number") {
          setRealRegisteredCount(d.contestRegisteredCount);
        }
      })
      .catch(() => {});
    if (stu) {
      setFullName(stu.name === "طالب مِقياس" ? "" : stu.name);
      setPhone(stu.phone || "");
      setStream(stu.stream);
      setGovernorate(stu.governorate);
      setIsPremium(Boolean(stu.isPremium));
      setRefCode(stu.referralCode || "");
    }

    const regs = readJson<ContestRegistration[]>(REG_KEY, []).filter(
      (r) => r.contestId === CONTEST_CONFIG.id
    );
    const existingReg =
      (stu?.phone
        ? regs.find(
            (r) =>
              normalizeEgyptianPhone(r.phone) ===
              normalizeEgyptianPhone(stu.phone)
          )
        : null) || regs[0];
    if (existingReg) {
      setMyReg(existingReg);
      const subs = readJson<ContestSubmission[]>(SUB_KEY, []).filter(
        (s) =>
          s.contestId === CONTEST_CONFIG.id &&
          normalizeEgyptianPhone(s.phone) ===
            normalizeEgyptianPhone(existingReg.phone)
      );
      if (subs[0]) setMySubmission(subs[0]);
    }

    return () => clearInterval(t);
  }, []);

  // Track tab switches (visibilitychange) during live contest for anti-cheat review
  useEffect(() => {
    if (!inExam) return;
    const onVis = () => {
      if (document.hidden) {
        setTabSwitches((n) => n + 1);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [inExam]);

  // Countdown timer during live contest
  useEffect(() => {
    if (!inExam) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [inExam]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 4) {
      setRegError("اكتب اسمك الكامل (ثنائي على الأقل) لتأكيد الجائزة.");
      return;
    }
    if (!isValidEgyptianMobile(phone)) {
      setRegError(
        "اكتب رقم واتساب مصري حقيقي وصحيح (١١ رقم يبدأ بـ 010 أو 011 أو 012 أو 015)."
      );
      return;
    }
    const cleanPhone = normalizeEgyptianPhone(phone);
    const regs = readJson<ContestRegistration[]>(REG_KEY, []);
    const duplicate = regs.find(
      (r) =>
        r.contestId === CONTEST_CONFIG.id &&
        normalizeEgyptianPhone(r.phone) === cleanPhone
    );
    if (duplicate) {
      setRegError("الرقم ده مسجّل بالفعل في المسابقة — غير مسموح بتكرار الحجز.");
      setMyReg(duplicate);
      return;
    }

    const newReg: ContestRegistration = {
      contestId: CONTEST_CONFIG.id,
      fullName: fullName.trim(),
      phone: cleanPhone,
      stream,
      governorate,
      registeredAt: new Date().toISOString(),
    };

    // Server-side duplicate check across all devices & sessions
    try {
      const res = await fetch("/api/public/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "contest_register",
          contestRegistration: newReg,
        }),
      });
      if (res.status === 409) {
        const data = (await res.json()) as { existing?: ContestRegistration };
        setRegError(
          "الرقم ده مسجّل بالفعل في المسابقة من قبل — غير مسموح بتكرار الحجز."
        );
        if (data.existing) {
          setMyReg(data.existing);
        }
        return;
      }
      if (res.status === 400) {
        setRegError("رقم الواتساب غير صالح — تأكد من كتابة رقم مصري حقيقي.");
        return;
      }
    } catch {
      // Offline fallback to local storage
    }

    writeJson(REG_KEY, [newReg, ...regs]);
    setMyReg(newReg);
    setRegError("");
  };

  const handleStartLiveContest = () => {
    if (!myReg || mySubmission) return;
    const qs = buildShuffledContestQuestions(
      myReg.stream,
      CONTEST_CONFIG.questionCount
    );
    setExamQuestions(qs);
    setQIdx(0);
    setAnswers({});
    setTabSwitches(0);
    setSecondsLeft(CONTEST_CONFIG.durationMinutes * 60);
    examStartRef.current = Date.now();
    setInExam(true);
  };

  const handleFinishLiveContest = () => {
    if (!myReg) return;
    let score = 0;
    for (const q of examQuestions) {
      if (answers[q.id] === q.correctIndex) score++;
    }
    const elapsedSeconds = Math.max(
      1,
      Math.round((Date.now() - examStartRef.current) / 1000)
    );
    const sub: ContestSubmission = {
      contestId: CONTEST_CONFIG.id,
      phone: myReg.phone,
      fullName: myReg.fullName,
      stream: myReg.stream,
      score,
      total: examQuestions.length,
      elapsedSeconds,
      tabSwitches,
      submittedAt: new Date().toISOString(),
    };
    const subs = readJson<ContestSubmission[]>(SUB_KEY, []);
    writeJson(SUB_KEY, [sub, ...subs]);
    setMySubmission(sub);
    setInExam(false);
  };

  const shareContestWhatsapp = useMemo(() => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://meqyas.app";
    const url = refCode
      ? `${origin}/contest?ref=${encodeURIComponent(refCode)}`
      : `${origin}/contest`;
    const text = `🏆 سجّلت في «${CONTEST_CONFIG.title}» يوم ${CONTEST_CONFIG.dateLabelArabic}!\nجوائز ١,٠٠٠ ج.م كاش + اشتراكات VIP لأول ١٠ مراكز.\nادخل احجز مكانك واتحداني:\n${url}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [refCode]);

  const googleCalendarUrl = useMemo(() => {
    const start = new Date(CONTEST_CONFIG.dateISO);
    const end = new Date(
      start.getTime() + CONTEST_CONFIG.durationMinutes * 60 * 1000
    );
    const fmt = (d: Date) =>
      d
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}Z$/, "Z");
    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: CONTEST_CONFIG.title,
      dates: `${fmt(start)}/${fmt(end)}`,
      details:
        "مسابقة مِقياس الشهرية لطلاب ٣ ثانوي — جوائز كاش وVIP لأعلى درجة وأسرع وقت.",
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }, []);

  // LIVE CONTEST EXAM SCREEN
  if (inExam && examQuestions[qIdx]) {
    const q = examQuestions[qIdx];
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;

    return (
      <div className="max-w-lg mx-auto px-4 py-6 pb-20 space-y-5">
        <div className="flex items-center justify-between gap-2 bg-slate-900 text-white px-4 py-3 rounded-2xl">
          <span className="text-xs font-black">
            سؤال {qIdx + 1} من {examQuestions.length}
          </span>
          <span
            dir="ltr"
            className="inline-flex items-center gap-1 text-sm font-black text-amber-300"
          >
            <Clock className="w-4 h-4" />
            {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
          </span>
        </div>

        <div className="bg-white rounded-3xl p-5 border-2 border-slate-200 space-y-4">
          <h2 className="text-base sm:text-lg font-black text-slate-900 leading-relaxed">
            <BidiText text={q.text} />
          </h2>
          <div className="space-y-2.5">
            {q.options.map((opt, idx) => {
              const selected = answers[q.id] === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    setAnswers((prev) => ({ ...prev, [q.id]: idx }))
                  }
                  className={`w-full text-right p-3.5 rounded-2xl border-2 border-b-4 font-bold text-sm transition ${
                    selected
                      ? "border-blue-600 bg-blue-50 text-blue-950"
                      : "border-slate-200 bg-white text-slate-800 hover:border-slate-300"
                  }`}
                >
                  <BidiText text={opt} />
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2">
            {qIdx > 0 ? (
              <button
                type="button"
                onClick={() => setQIdx((i) => i - 1)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
              >
                السابق
              </button>
            ) : (
              <span />
            )}

            {qIdx < examQuestions.length - 1 ? (
              <button
                type="button"
                onClick={() => setQIdx((i) => i + 1)}
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs"
              >
                التالي
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinishLiveContest}
                className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm"
              >
                تسليم إجابات المسابقة
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const pad = (n: number) => String(n).padStart(2, "0");
  const blockedByVip = CONTEST_CONFIG.accessMode === "vip_only" && !isPremium;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 pb-20 space-y-6">
      {/* Hero & Live Countdown */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-black bg-amber-400 text-slate-950 px-3 py-1 rounded-full">
            <Trophy className="w-3.5 h-3.5" />
            <span>مسابقة مِقياس الشهرية</span>
          </span>
          <span className="text-xs font-bold bg-white/10 px-3 py-1 rounded-full text-emerald-300">
            {CONTEST_CONFIG.accessMode === "open_free"
              ? "مشاركة مجانية مفتوحة"
              : "حصرية لمشتركي VIP"}
          </span>
          {realRegisteredCount >= 25 && (
            <span className="text-xs font-black bg-emerald-500/20 border border-emerald-400/40 px-3 py-1 rounded-full text-emerald-200">
              👥 سجل حتى الآن {realRegisteredCount} طالب فعلي
            </span>
          )}
        </div>

        <div>
          <h1 className="text-2xl sm:text-4xl font-black leading-tight">
            {CONTEST_CONFIG.title}
          </h1>
          <p className="text-xs sm:text-sm text-amber-200 font-bold mt-2">
            📅 {CONTEST_CONFIG.dateLabelArabic} • {CONTEST_CONFIG.questionCount}{" "}
            سؤال في {CONTEST_CONFIG.durationMinutes} دقيقة • الشُعب: علمي علوم
            وعلمي رياضة
          </p>
        </div>

        {CONTEST_CONFIG.status === "upcoming" && (
          <div
            dir="ltr"
            className="grid grid-cols-4 gap-2.5 text-center bg-white/10 rounded-2xl p-3 border border-white/15"
          >
            {[
              { val: countdown ? pad(countdown.days) : "--", label: "يوم" },
              { val: countdown ? pad(countdown.hours) : "--", label: "ساعة" },
              {
                val: countdown ? pad(countdown.minutes) : "--",
                label: "دقيقة",
              },
              {
                val: countdown ? pad(countdown.seconds) : "--",
                label: "ثانية",
              },
            ].map((b) => (
              <div key={b.label} className="bg-slate-950/60 rounded-xl py-2.5">
                <p className="text-2xl sm:text-3xl font-black text-amber-300 tabular-nums">
                  {b.val}
                </p>
                <p className="text-[11px] font-bold text-slate-300">{b.label}</p>
              </div>
            ))}
          </div>
        )}

        {CONTEST_CONFIG.status === "ended" && (
          <div className="p-4 rounded-2xl bg-amber-400/15 border border-amber-400/40 text-amber-100 text-xs sm:text-sm font-bold">
            {CONTEST_CONFIG.endedNotice}
          </div>
        )}
      </div>

      {/* Prizes & Tie-Breaker Criteria */}
      <div className="bg-white rounded-3xl p-6 border-2 border-amber-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <span>جوائز الأوائل ومعيار الفوز</span>
          </h2>
          <span className="text-xs font-extrabold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full">
            أعلى درجة، وعند التساوي أسرع وقت إجابة
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {CONTEST_CONFIG.prizes.map((p) => (
            <div
              key={p.rankLabel}
              className={`p-4 rounded-2xl border-2 ${
                p.highlight
                  ? "bg-amber-50/70 border-amber-300"
                  : "bg-slate-50 border-slate-200"
              }`}
            >
              <p className="text-xs font-black text-slate-600">{p.rankLabel}</p>
              <p className="text-base font-black text-slate-900 mt-1">
                {p.reward}
              </p>
            </div>
          ))}
        </div>

        <p className="text-xs font-bold text-slate-500">
          💡 {CONTEST_CONFIG.prizesNote}
        </p>
      </div>

      {/* Registration / Live Start / Submission Status */}
      {mySubmission ? (
        <div className="bg-emerald-50 rounded-3xl p-6 border-2 border-emerald-300 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
          <h2 className="text-xl font-black text-slate-900">
            تم تسجيل نتيجتك في المسابقة بنجاح! 🎉
          </h2>
          <p className="text-sm font-extrabold text-emerald-800">
            الدرجة: {mySubmission.score} / {mySubmission.total} • الزمن:{" "}
            {mySubmission.elapsedSeconds} ثانية
          </p>
          <p className="text-xs text-slate-600 font-semibold">
            يتم مراجعة نتائج الأوائل والتواصل مع الفائزين على واتساب (
            <span dir="ltr">{mySubmission.phone}</span>).
          </p>
        </div>
      ) : blockedByVip ? (
        <div className="bg-white rounded-3xl p-6 border-2 border-amber-300 text-center space-y-3">
          <Lock className="w-8 h-8 text-amber-600 mx-auto" />
          <h2 className="text-lg font-black text-slate-900">
            المسابقة الحالية متاحة لمشتركي VIP فقط
          </h2>
          <Link
            href="/subscribe?reason=contest"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm"
          >
            <Crown className="w-4 h-4" />
            <span>فعّل VIP وشارك في المسابقة</span>
          </Link>
        </div>
      ) : myReg ? (
        <div className="bg-white rounded-3xl p-6 border-2 border-emerald-300 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5 text-emerald-700">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <div>
              <h2 className="text-lg font-black text-slate-900">
                تم حجز مكانك في المسابقة يا {myReg.fullName}! ✓
              </h2>
              <p className="text-xs text-slate-500 font-bold">
                رقم الواتساب المسجل:{" "}
                <span dir="ltr">{myReg.phone}</span> •{" "}
                {myReg.stream === "science_math" ? "علمي رياضة" : "علمي علوم"} •{" "}
                {myReg.governorate}
              </p>
            </div>
          </div>

          {/* Start Button controlled by CONTEST_CONFIG.status */}
          {CONTEST_CONFIG.status === "upcoming" ? (
            <button
              type="button"
              disabled
              className="w-full py-3.5 rounded-2xl bg-slate-200 text-slate-500 font-black text-sm cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>يُفتح زر بدء المسابقة عند انتهاء العدّ التنازلي</span>
            </button>
          ) : CONTEST_CONFIG.status === "live" ? (
            <button
              type="button"
              onClick={handleStartLiveContest}
              className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-4 border-emerald-800 text-white font-black text-base flex items-center justify-center gap-2 transition"
            >
              <Trophy className="w-5 h-5" />
              <span>ابدأ امتحان المسابقة الآن (محاولة واحدة)</span>
            </button>
          ) : (
            <div className="p-3 rounded-xl bg-slate-100 text-center text-xs font-bold text-slate-600">
              {CONTEST_CONFIG.endedNotice}
            </div>
          )}

          {/* Post-Registration Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
            <button
              type="button"
              onClick={downloadContestIcs}
              className="py-2.5 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-black text-xs flex items-center justify-center gap-1.5 transition"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>أضف للتقويم (.ics)</span>
            </button>

            <a
              href={googleCalendarUrl}
              target="_blank"
              rel="noreferrer"
              className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-xs flex items-center justify-center gap-1.5 transition"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Google Calendar ↗</span>
            </a>

            <a
              href={shareContestWhatsapp}
              target="_blank"
              rel="noreferrer"
              className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>تحدّى صحابك واتساب</span>
            </a>
          </div>

          <Link
            href="/"
            className="w-full py-3 rounded-xl bg-slate-900 hover:bg-blue-700 text-white font-black text-xs flex items-center justify-center gap-1.5 transition"
          >
            <span>اتدرّب دلوقتي للمسابقة (ابدأ قياس مجاني)</span>
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>
      ) : CONTEST_CONFIG.status !== "ended" ? (
        <div className="bg-white rounded-3xl p-6 border-2 border-slate-200 shadow-sm space-y-4">
          <h2 className="text-lg font-black text-slate-900">
            احجز مكانك مسبقاً في المسابقة (مجاناً)
          </h2>

          <form onSubmit={handleRegister} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: أحمد محمود علي"
                  className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-sm font-bold focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  رقم الواتساب (للتواصل عند الفوز)
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01012345678"
                  className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-right text-sm font-bold focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  الشعبة
                </label>
                <select
                  value={stream}
                  onChange={(e) => setStream(e.target.value as StreamType)}
                  className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-sm font-bold focus:border-blue-600 focus:outline-none"
                >
                  <option value="science_bio">علمي علوم</option>
                  <option value="science_math">علمي رياضة</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  المحافظة
                </label>
                <select
                  value={governorate}
                  onChange={(e) => setGovernorate(e.target.value)}
                  className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-sm font-bold focus:border-blue-600 focus:outline-none"
                >
                  {EGYPT_GOVERNORATES.map((g) => (
                    <option key={g.name} value={g.name}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {regError && (
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-600 bg-rose-50 px-3 py-2 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{regError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-4 border-emerald-800 text-white font-black text-base transition"
            >
              تأكيد حجز مكاني في المسابقة
            </button>
          </form>
        </div>
      ) : null}

      {/* Integrity & Anti-Cheat Rules Box */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 space-y-3">
        <h2 className="text-base font-black flex items-center gap-2 text-emerald-300">
          <ShieldCheck className="w-5 h-5 shrink-0" />
          <span>شروط النزاهة ومنع الغش</span>
        </h2>
        <ul className="space-y-2 text-xs sm:text-sm text-slate-200 font-semibold leading-relaxed list-disc pr-5">
          <li>
            الامتحان محدد بوقت صارم ({CONTEST_CONFIG.durationMinutes} دقيقة) مع{" "}
            <strong>محاولة واحدة فقط لكل رقم واتساب</strong>.
          </li>
          <li>
            ترتيب الأسئلة وترتيب الاختيارات عشوائي تماماً لكل متسابق لمنع النقل
            الجماعي.
          </li>
          <li>
            يُسجّل الزمن الفعلي للإجابة بالثانية لكسر التعادل، كما يُرصد تكرار
            الخروج من صفحة الامتحان للمراجعة.
          </li>
          <li>
            <strong>شرط استلام الجوائز النقدية:</strong> مكالمة فيديو سريعة (٥
            دقائق) لمراجعة سؤالين أو ثلاثة مع الفائزين قبل تحويل الجائزة على
            فودافون كاش أو InstaPay.
          </li>
          <li>
            تُلغى تلقائياً نتيجة أي محاولة غش أو تسجيل متكرر بأكثر من رقم.
          </li>
        </ul>
      </div>
    </div>
  );
}
