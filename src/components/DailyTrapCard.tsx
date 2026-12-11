"use client";

import { useState } from "react";
import { CheckCircle2, Flame, Sparkles, XCircle, Zap } from "lucide-react";
import {
  awardXp,
  playCorrectSound,
  playWrongSound,
} from "@/lib/gamification";

interface TrapItem {
  subject: string;
  missRate: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const DAILY_TRAPS: TrapItem[] = [
  {
    subject: "فيزياء ٣ ثانوي",
    missRate: "٧٢٪ من الطلاب بيغلطوا فيه",
    question:
      "عند زيادة طول سلك نحاسي للضعف عند ثبوت درجة الحرارة، فإن مقاومته النوعية...",
    options: ["تزداد للضعف", "تقل للنصف", "لا تتغير أبداً", "تزداد لـ ٤ أمثال"],
    correctIndex: 2,
    explanation:
      "فخ مشهور! المقاومة النوعية خاصية مميزة للمادة لا تتغير أبداً بالطول أو المساحة، تتغير فقط بنوع المادة أو درجة الحرارة.",
  },
  {
    subject: "كيمياء ٣ ثانوي",
    missRate: "٦٨٪ من الطلاب بيغلطوا فيه",
    question:
      "عند استخدام عامل حفاز في تفاعل كيميائي، فإن قيمة التغير في المحتوى الحراري (ΔH)...",
    options: ["تقل", "تزداد", "لا تتغير", "تصبح صفراً"],
    correctIndex: 2,
    explanation:
      "الحفاز يقلل طاقة التنشيط فقط ولا يغيّر ΔH أبداً لأن طاقة المتفاعلات والنواتج ثابتتان!",
  },
  {
    subject: "نحو ٣ ثانوي",
    missRate: "٧٥٪ من الطلاب بيغلطوا فيه",
    question:
      "«لا تُهملْ دروسَك تفشلُ» — ما الإعراب الصحيح للفعل المضارع (تفشلُ)؟",
    options: [
      "مجزوم في جواب الطلب",
      "مرفوع بالضمة (لأنه أمر غير محبوب بعد النهي)",
      "منصوب بالفتحة",
      "مبني على السكون",
    ],
    correctIndex: 1,
    explanation:
      "شرط جزم المضارع في جواب الطلب بعد النهي أن يكون أمراً محبوباً! الفشل أمر غير محبوب فيُرفع المضارع!",
  },
  {
    subject: "إنجليزي ٣ ثانوي",
    missRate: "٧٠٪ من الطلاب بيغلطوا فيه",
    question:
      "This is the house ______ my grandfather built in 1980.",
    options: ["where", "which", "whose", "whom"],
    correctIndex: 1,
    explanation:
      "الفعل (built) يقع على المنزل نفسه كمفعول به بلا حرف جر مكان، فنستخدم (which) وليس where!",
  },
];

export default function DailyTrapCard() {
  // Deterministic daily rotation
  const dayIndex = new Date().getDate() % DAILY_TRAPS.length;
  const trap = DAILY_TRAPS[dayIndex];

  const [chosen, setChosen] = useState<number | null>(null);
  const [earnedXp, setEarnedXp] = useState(false);

  const handlePick = (idx: number) => {
    if (chosen !== null) return;
    setChosen(idx);
    if (idx === trap.correctIndex) {
      playCorrectSound();
      awardXp(20);
      setEarnedXp(true);
    } else {
      playWrongSound();
      awardXp(5);
    }
  };

  return (
    <section className="mt-6 rounded-3xl bg-white border-2 border-amber-200 p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="inline-flex items-center gap-1 text-[11px] font-black bg-amber-100 text-amber-900 px-2.5 py-1 rounded-full">
          <Zap className="w-3.5 h-3.5 text-amber-600 fill-amber-500" />
          <span>تحدي فخ اليوم • {trap.subject}</span>
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600">
          <Flame className="w-3.5 h-3.5" />
          <span>{trap.missRate}</span>
        </span>
      </div>

      <p className="text-sm sm:text-base font-black text-slate-900 leading-relaxed mb-3.5">
        {trap.question}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {trap.options.map((opt, idx) => {
          const isRight = idx === trap.correctIndex;
          const isPicked = chosen === idx;
          let cls =
            "border-slate-200 bg-slate-50/70 hover:border-amber-400 text-slate-800";
          if (chosen !== null && isRight) {
            cls = "border-emerald-500 bg-emerald-50 text-emerald-950";
          } else if (chosen !== null && isPicked && !isRight) {
            cls = "border-rose-400 bg-rose-50 text-rose-950";
          } else if (chosen !== null) {
            cls = "border-slate-100 opacity-50 text-slate-500";
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={chosen !== null}
              onClick={() => handlePick(idx)}
              className={`p-3 rounded-2xl border-2 border-b-4 text-right text-xs sm:text-sm font-bold flex items-center justify-between transition ${cls}`}
            >
              <span>{opt}</span>
              {chosen !== null && isRight && (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              {chosen !== null && isPicked && !isRight && (
                <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {chosen !== null && (
        <div
          className={`mt-3.5 p-3.5 rounded-2xl text-xs font-bold leading-relaxed ${
            chosen === trap.correctIndex
              ? "bg-emerald-50 text-emerald-950 border border-emerald-200"
              : "bg-rose-50 text-rose-950 border border-rose-200"
          }`}
        >
          <p className="font-black mb-1 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>
              {chosen === trap.correctIndex
                ? `عاش! صِدْت الفخ وكسبت +20 XP ⚡ — دلوقتي قِس مستواك الكامل فوق!`
                : `وقعت في الفخ (+5 XP محاولة)! ده بالظبط اللي بنكتشفهولك في امتحان الـ ١٥ دقيقة فوق!`}
            </span>
          </p>
          <p className="opacity-90">💡 {trap.explanation}</p>
          {earnedXp && (
            <p className="text-[11px] text-emerald-700 mt-1">
              ✓ اتضافت النقاط لرصيدك فوق!
            </p>
          )}
        </div>
      )}
    </section>
  );
}
