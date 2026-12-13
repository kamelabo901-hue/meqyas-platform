"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy } from "lucide-react";
import { CONTEST_CONFIG } from "@/config/contestConfig";

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function computeCountdown(targetIso: string): CountdownParts {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, expired: false };
}

export default function ContestCountdownBanner() {
  // Starts null on SSR and first client paint -> zero React hydration mismatch!
  const [parts, setParts] = useState<CountdownParts | null>(null);

  useEffect(() => {
    setParts(computeCountdown(CONTEST_CONFIG.dateISO));
    const timer = setInterval(() => {
      setParts(computeCountdown(CONTEST_CONFIG.dateISO));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="mb-5 rounded-3xl bg-gradient-to-l from-slate-900 via-indigo-950 to-slate-900 text-white p-4 sm:p-5 border-2 border-amber-400/40 shadow-lg space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1 text-[11px] font-black bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-full">
            <Trophy className="w-3 h-3" />
            <span>
              {CONTEST_CONFIG.status === "live"
                ? "المسابقة شغالة الآن!"
                : CONTEST_CONFIG.status === "ended"
                ? "انتهت المسابقة"
                : "مسابقة مِقياس الشهرية"}
            </span>
          </span>
          <h2 className="text-base sm:text-lg font-black leading-snug">
            {CONTEST_CONFIG.title}
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-300 font-semibold">
            جوائز ١,٠٠٠ ج.م كاش + اشتراكات VIP لأول ١٠ مراكز •{" "}
            {CONTEST_CONFIG.accessMode === "open_free"
              ? "مفتوحة مجاناً"
              : "للمشتركين VIP"}
          </p>
        </div>
      </div>

      {/* Hydration-safe Live Countdown */}
      {CONTEST_CONFIG.status === "upcoming" && (
        <div
          dir="ltr"
          className="grid grid-cols-4 gap-2 text-center bg-white/10 rounded-2xl p-2.5 border border-white/10"
        >
          {[
            { val: parts ? pad(parts.days) : "--", label: "يوم" },
            { val: parts ? pad(parts.hours) : "--", label: "ساعة" },
            { val: parts ? pad(parts.minutes) : "--", label: "دقيقة" },
            { val: parts ? pad(parts.seconds) : "--", label: "ثانية" },
          ].map((box) => (
            <div key={box.label} className="bg-slate-950/60 rounded-xl py-1.5">
              <p className="text-lg sm:text-xl font-black text-amber-300 tabular-nums">
                {box.val}
              </p>
              <p className="text-[10px] font-bold text-slate-300">{box.label}</p>
            </div>
          ))}
        </div>
      )}

      <Link
        href="/contest"
        className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 transition"
      >
        <span>
          {CONTEST_CONFIG.status === "live"
            ? "ادخل المسابقة الآن"
            : "التفاصيل وحجز مكانك في المسابقة"}
        </span>
        <ArrowLeft className="w-4 h-4" />
      </Link>
    </div>
  );
}
