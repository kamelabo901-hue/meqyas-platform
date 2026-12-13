"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Flame, RefreshCw, Sparkles, XCircle, Zap } from "lucide-react";
import {
  awardXp,
  playCorrectSound,
  playWrongSound,
} from "@/lib/gamification";
import BidiText from "@/components/BidiText";

interface TrapItem {
  id: string;
  subject: string;
  missRate: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const DAILY_TRAPS: TrapItem[] = [
  {
    id: "phys-trap",
    subject: "فيزياء",
    missRate: "٧٢٪ بيغلطوا فيه",
    question:
      "عند زيادة طول سلك نحاسي للضعف عند ثبوت درجة الحرارة، فإن مقاومته النوعية...",
    options: ["تزداد للضعف", "تقل للنصف", "لا تتغير أبداً", "تزداد لـ ٤ أمثال"],
    correctIndex: 2,
    explanation:
      "المقاومة النوعية خاصية مميزة للمادة لا تتغير أبداً بالطول أو المساحة، تتغير فقط بنوع المادة أو درجة الحرارة.",
  },
  {
    id: "chem-trap",
    subject: "كيمياء",
    missRate: "٦٨٪ بيغلطوا فيه",
    question:
      "عند استخدام عامل حفاز في تفاعل كيميائي، فإن قيمة التغير في المحتوى الحراري (ΔH)...",
    options: ["تقل", "تزداد", "لا تتغير", "تصبح صفراً"],
    correctIndex: 2,
    explanation:
      "الحفاز يقلل طاقة التنشيط فقط ولا يغيّر ΔH أبداً لأن طاقة المتفاعلات والنواتج ثابتتان!",
  },
  {
    id: "arab-trap",
    subject: "عربي",
    missRate: "٧٥٪ بيغلطوا فيه",
    question:
      "«لا تُهملْ دروسَك تفشلُ» — ما الإعراب الصحيح للفعل المضارع (تفشلُ)؟",
    options: [
      "مجزوم في جواب الطلب",
      "مرفوع بالضمة (أمر غير محبوب)",
      "منصوب بالفتحة",
      "مبني على السكون",
    ],
    correctIndex: 1,
    explanation:
      "شرط جزم المضارع في جواب الطلب بعد النهي أن يكون أمراً محبوباً! الفشل غير محبوب فيُرفع المضارع!",
  },
  {
    id: "eng-trap",
    subject: "إنجليزي",
    missRate: "٧٠٪ بيغلطوا فيه",
    question:
      "This is the house ______ my grandfather built in 1980.",
    options: ["where", "which", "whose", "whom"],
    correctIndex: 1,
    explanation:
      "الفعل (built) يقع على المنزل نفسه كمفعول به بلا حرف جر مكان، فنستخدم (which) وليس where!",
  },
];

const SOLVED_TRAPS_KEY = "meqyas_solved_traps_v1";
const SOLVED_TRAPS_ANS_KEY = "meqyas_solved_traps_ans_v1";

function readSolvedAnswers(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(SOLVED_TRAPS_ANS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function saveSolvedAnswer(token: string, chosenIdx: number): void {
  if (typeof window === "undefined") return;
  try {
    const map = readSolvedAnswers();
    map[token] = chosenIdx;
    window.localStorage.setItem(SOLVED_TRAPS_ANS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function todayPrefix(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export default function DailyTrapCard() {
  const [trapIdx, setTrapIdx] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [xpGrantedNow, setXpGrantedNow] = useState<number>(0);

  useEffect(() => {
    const idx = new Date().getDate() % DAILY_TRAPS.length;
    setTrapIdx(idx);
    const token = `${todayPrefix()}:${DAILY_TRAPS[idx].id}`;
    const saved = readSolvedAnswers()[token];
    if (typeof saved === "number") {
      setChosen(saved);
    }
  }, []);

  const trap = DAILY_TRAPS[trapIdx];

  const handlePick = (idx: number) => {
    if (chosen !== null) return;
    setChosen(idx);

    const claimToken = `${todayPrefix()}:${trap.id}`;
    saveSolvedAnswer(claimToken, idx);
    let alreadyClaimed = false;
    try {
      const raw = window.localStorage.getItem(SOLVED_TRAPS_KEY);
      const list: string[] = raw ? JSON.parse(raw) : [];
      if (list.includes(claimToken)) {
        alreadyClaimed = true;
      } else {
        list.push(claimToken);
        window.localStorage.setItem(
          SOLVED_TRAPS_KEY,
          JSON.stringify(list.slice(-30))
        );
      }
    } catch {
      // ignore
    }

    if (idx === trap.correctIndex) {
      playCorrectSound();
      if (!alreadyClaimed) {
        awardXp(20);
        setXpGrantedNow(20);
      } else {
        setXpGrantedNow(0);
      }
    } else {
      playWrongSound();
      if (!alreadyClaimed) {
        awardXp(5);
        setXpGrantedNow(5);
      } else {
        setXpGrantedNow(0);
      }
    }
  };

  const handleNextTrap = () => {
    const nextIdx = (trapIdx + 1) % DAILY_TRAPS.length;
    setTrapIdx(nextIdx);
    const nextToken = `${todayPrefix()}:${DAILY_TRAPS[nextIdx].id}`;
    const saved = readSolvedAnswers()[nextToken];
    setChosen(typeof saved === "number" ? saved : null);
    setXpGrantedNow(0);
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
        <BidiText text={trap.question} />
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
              <span>
                <BidiText text={opt} />
              </span>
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
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
            <span>
              {chosen === trap.correctIndex
                ? `عاش! صِدْت الفخ${
                    xpGrantedNow > 0 ? ` وكسبت +${xpGrantedNow} XP ⚡` : ""
                  }`
                : `وقعت في الفخ! ده بالظبط اللي بنكتشفهولك في امتحان الـ ١٥ دقيقة فوق!`}
            </span>
          </p>
          <p className="opacity-90">
            💡 <BidiText text={trap.explanation} />
          </p>

          <button
            type="button"
            onClick={handleNextTrap}
            className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-black text-indigo-700 hover:underline"
          >
            <RefreshCw className="w-3 h-3" />
            <span>جرّب فخ مادة تانية</span>
          </button>
        </div>
      )}
    </section>
  );
}
