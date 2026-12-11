"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Clock, Flame, Swords, Trophy } from "lucide-react";
import { EGYPT_GOVERNORATES } from "@/data/egyptGovernorates";
import { getSubjectMeta } from "@/data/curriculumIndex";
import {
  captureIncomingReferralCode,
  fetchDuelSnapshot,
  getCurrentStudent,
} from "@/lib/platformStore";
import { DuelSnapshot, StreamType } from "@/types/platform";

function ChallengeContent() {
  const params = useParams<{ attemptId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const attemptId = params.attemptId;

  const [duel, setDuel] = useState<DuelSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [governorate, setGovernorate] = useState("القاهرة");
  const [stream, setStream] = useState<StreamType>("science_bio");

  useEffect(() => {
    const qRef = searchParams.get("ref");
    if (qRef && qRef.toUpperCase().startsWith("MQ-")) {
      captureIncomingReferralCode(qRef);
    }

    const stu = getCurrentStudent();
    if (stu) {
      setGovernorate(stu.governorate);
      setStream(stu.stream);
    }

    fetchDuelSnapshot(attemptId).then((snap) => {
      if (snap) {
        setDuel(snap);
        if (!stu) setGovernorate(snap.governorate);
      }
      setLoading(false);
    });
  }, [attemptId, searchParams]);

  if (loading) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center font-bold text-slate-500">
        جاري تحميل التحدي...
      </div>
    );
  }

  if (!duel) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <p className="font-black text-slate-700">
          التحدي ده غير موجود أو انتهت صلاحيته.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-blue-600 text-white font-black text-sm"
        >
          <span>ابدأ اختبار قياس جديد</span>
          <ArrowLeft className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const subjectMeta = getSubjectMeta(duel.subjectId);
  const mins = Math.max(1, Math.round(duel.timeTakenSeconds / 60));

  const acceptChallenge = () => {
    const qs = new URLSearchParams({
      gov: governorate,
      stream,
      duel: duel.attemptId,
    });
    router.push(`/exam/${duel.subjectId}?${qs.toString()}`);
  };

  return (
    <div className="max-w-md mx-auto px-4 pt-6 pb-16">
      <div className="meqyas-blueprint text-white rounded-3xl p-6 shadow-2xl border-2 border-blue-500/40 text-center space-y-5">
        <div className="inline-flex items-center gap-1.5 text-xs font-black bg-amber-400 text-slate-950 px-3.5 py-1 rounded-full">
          <Swords className="w-4 h-4" />
          <span>تحدي راس براس (١ ضد ١)</span>
        </div>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand-mascot.jpg"
          alt="مِقياس"
          className="w-20 h-20 rounded-2xl object-cover border-2 border-amber-400 mx-auto shadow-lg"
        />

        <div>
          <h1 className="text-2xl font-black leading-snug">
            <span className="text-amber-300">{duel.challengerName}</span>{" "}
            بيتحداك في {subjectMeta?.name}!
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            هتمتحن <strong>نفس الـ {duel.total} سؤال بالمللي</strong> ونشوف مين
            أعلى ومين أسرع!
          </p>
        </div>

        {/* Challenger Score & Time Box */}
        <div className="grid grid-cols-2 gap-3 bg-white/10 backdrop-blur rounded-2xl p-4 border border-white/15">
          <div>
            <p className="text-[11px] text-slate-300 font-bold">
              درجة {duel.challengerName}
            </p>
            <p className="text-3xl font-black text-amber-300 mt-0.5 flex items-center justify-center gap-1">
              <Trophy className="w-5 h-5" />
              <span>
                {duel.score}/{duel.total}
              </span>
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-300 font-bold">خلصهم في وقت</p>
            <p className="text-2xl font-black text-emerald-300 mt-1 flex items-center justify-center gap-1">
              <Clock className="w-4 h-4" />
              <span>{mins} د</span>
            </p>
          </div>
        </div>

        {/* Governorate Picker */}
        <div className="text-right space-y-2">
          <label className="block text-xs font-bold text-slate-300">
            اختار محافظتك وشعبتك قبل ما تبدأ المواجهة:
          </label>
          <div className="grid grid-cols-5 gap-2">
            <select
              value={governorate}
              onChange={(e) => setGovernorate(e.target.value)}
              className="col-span-3 rounded-xl bg-white text-slate-900 px-3 py-2.5 text-xs sm:text-sm font-black focus:outline-none"
            >
              {EGYPT_GOVERNORATES.map((g) => (
                <option key={g.name} value={g.name}>
                  {g.name}
                </option>
              ))}
            </select>
            <select
              value={stream}
              onChange={(e) => setStream(e.target.value as StreamType)}
              className="col-span-2 rounded-xl bg-white text-slate-900 px-3 py-2.5 text-xs sm:text-sm font-black focus:outline-none"
            >
              <option value="science_bio">علوم</option>
              <option value="science_math">رياضة</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={acceptChallenge}
          className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 text-slate-950 font-black text-base sm:text-lg flex items-center justify-center gap-2 shadow-xl transition"
        >
          <Flame className="w-5 h-5 fill-current" />
          <span>
            اقبل التحدي واكسر رقم {duel.challengerName}
          </span>
          <ArrowLeft className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

export default function ChallengePage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center font-bold text-slate-500">...</div>
      }
    >
      <ChallengeContent />
    </Suspense>
  );
}
