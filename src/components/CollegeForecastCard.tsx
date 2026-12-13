"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Crown,
  GraduationCap,
  HeartHandshake,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { predictEndOfYearOutcome } from "@/lib/collegePredictor";
import { StreamType } from "@/types/platform";

interface Props {
  score: number;
  total: number;
  stream: StreamType;
  studentName?: string;
  isPremium?: boolean;
  attemptId?: string;
  testedSubjectsCount?: number;
  totalStreamSubjects?: number;
}

export default function CollegeForecastCard({
  score,
  total,
  stream,
  studentName,
  isPremium = false,
  attemptId,
  testedSubjectsCount = 1,
  totalStreamSubjects = 5,
}: Props) {
  const forecast = predictEndOfYearOutcome({
    score,
    total,
    stream,
    studentName,
    testedSubjectsCount,
    totalStreamSubjects,
  });

  const streamLabel = stream === "science_math" ? "علمي رياضة" : "علمي علوم";

  const toneBox =
    forecast.tone === "emerald"
      ? "bg-emerald-50 border-emerald-200 text-emerald-950"
      : forecast.tone === "amber"
      ? "bg-amber-50 border-amber-200 text-amber-950"
      : "bg-blue-50 border-blue-200 text-blue-950";

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              مؤشر مستواك الفعلي مقارنة بتنسيق ({streamLabel})
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              {forecast.formulaNote}
            </p>
          </div>
        </div>
        <span className="text-xs font-extrabold bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
          نظام ٣٢٠ درجة
        </span>
      </div>

      {/* Current vs After Fixing 3 Weak Lessons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Current Trajectory */}
        <div className="rounded-2xl p-5 bg-slate-50 border-2 border-slate-200">
          <p className="text-xs font-bold text-slate-500 mb-1">
            لو فضلت بنفس مستواك الحالي:
          </p>
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-3xl font-black text-slate-900">
              {forecast.currentProjectedPercent}%
            </span>
            <span className="text-xs font-bold text-slate-500">
              (حوالي {forecast.currentProjectedOutOf320} / 320)
            </span>
          </div>
          <div className="p-3 rounded-xl bg-white border border-slate-200">
            <p className="text-[11px] font-bold text-slate-400">
              أعلى كلية متوقعة حالياً:
            </p>
            <p className="font-black text-sm text-slate-900 mt-0.5">
              {forecast.currentCollege}
            </p>
          </div>
        </div>

        {/* Potential Trajectory After Remedial */}
        <div className="rounded-2xl p-5 bg-gradient-to-br from-emerald-50 to-teal-50 border-2 border-emerald-300">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs font-extrabold text-emerald-800">
              لو عالجت الـ ٣ دروس الضعيفة اللي تحت:
            </p>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-3xl font-black text-emerald-700">
              {forecast.potentialProjectedPercent}%
            </span>
            <span className="text-xs font-bold text-emerald-700/80">
              (حوالي {forecast.potentialProjectedOutOf320} / 320)
            </span>
          </div>
          <div className="p-3 rounded-xl bg-white/90 border border-emerald-200">
            <p className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              <span>تقدر تلحق بإذن الله:</span>
            </p>
            <p className="font-black text-sm text-emerald-950 mt-0.5">
              {forecast.potentialCollege}
            </p>
          </div>
        </div>
      </div>

      {/* Warm Motivational Message + Direct Subscription Trigger */}
      <div className={`rounded-2xl p-4 sm:p-5 border ${toneBox}`}>
        <div className="flex items-start gap-3">
          <HeartHandshake className="w-6 h-6 shrink-0 mt-0.5 text-blue-600" />
          <div className="flex-1">
            <h3 className="font-black text-sm sm:text-base mb-1">
              {forecast.motivationTitle}
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed font-semibold opacity-90">
              {forecast.motivationMessage}
            </p>

            {!isPremium && (
              <div className="mt-4 pt-3.5 border-t border-slate-900/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs sm:text-sm font-black text-slate-900 leading-relaxed">
                  💡 مع اشتراك <strong>«مِقياس» (٤٩ ج/شهر)</strong> بتفتح
                  امتحانات متخصصة على كل باب لوحده وباقي المحطات العلاجية
                  وملخصات الـ ٦ مواد عشان تقفّل ثغراتك خطوة بخطوة.
                </p>
                <Link
                  href={
                    attemptId
                      ? `/subscribe?attemptId=${attemptId}`
                      : "/subscribe"
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-700 text-white font-black text-xs shrink-0 shadow-md transition"
                >
                  <Crown className="w-4 h-4 text-amber-400" />
                  <span>اشترك معانا واقفل ثغراتك</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
