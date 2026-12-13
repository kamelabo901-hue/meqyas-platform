import { StreamType } from "@/types/platform";

export interface CollegeTier {
  minPercent: number;
  college: string;
  tierLabel: string;
}

export const SUBJECT_WEIGHTS_320: Record<string, number> = {
  arabic: 80,
  english: 60,
  physics: 60,
  chemistry: 60,
  biology: 60,
  math: 60,
};

const SCIENCE_BIO_TIERS: CollegeTier[] = [
  { minPercent: 92, college: "كلية الطب البشري (حكومي)", tierLabel: "قمة علمي علوم" },
  { minPercent: 90, college: "طب الأسنان أو العلاج الطبيعي", tierLabel: "كليات القمة الطبية" },
  { minPercent: 88, college: "كلية الصيدلة (حكومي)", tierLabel: "كليات القمة الطبية" },
  { minPercent: 84, college: "الطب البيطري أو الحاسبات والذكاء الاصطناعي", tierLabel: "كليات مميزة" },
  { minPercent: 78, college: "كلية العلوم أو التمريض أو الألسن", tierLabel: "مستوى جيد جداً" },
  { minPercent: 70, college: "الزراعة أو التجارة أو التربية", tierLabel: "مستوى متوسط" },
  { minPercent: 50, college: "المعاهد العليا أو التجارة انتساب", tierLabel: "يحتاج خطة إنقاذ سريعة" },
  { minPercent: 0, college: "دون حد النجاح (٥٠٪) — تحتاج خطة إنقاذ عاجلة أولاً", tierLabel: "تحت حد النجاح" },
];

const SCIENCE_MATH_TIERS: CollegeTier[] = [
  { minPercent: 89, college: "هندسة البترول أو هندسة القاهرة / عين شمس", tierLabel: "قمة علمي رياضة" },
  { minPercent: 84, college: "كلية الهندسة (حكومي)", tierLabel: "كليات القمة الهندسية" },
  { minPercent: 79, college: "الحاسبات والذكاء الاصطناعي (رياضة)", tierLabel: "كليات التكنولوجيا" },
  { minPercent: 73, college: "التخطيط العمراني أو الفنون التطبيقية أو العلوم", tierLabel: "كليات مميزة" },
  { minPercent: 66, college: "التجارة أو التربية أو الألسن", tierLabel: "مستوى متوسط" },
  { minPercent: 50, college: "المعاهد الهندسية العليا أو التجارة انتساب", tierLabel: "يحتاج خطة إنقاذ سريعة" },
  { minPercent: 0, college: "دون حد النجاح (٥٠٪) — تحتاج خطة إنقاذ عاجلة أولاً", tierLabel: "تحت حد النجاح" },
];

export interface ForecastResult {
  currentProjectedPercent: number;
  currentProjectedOutOf320: number;
  currentCollege: string;
  currentTierLabel: string;
  potentialProjectedPercent: number;
  potentialProjectedOutOf320: number;
  potentialCollege: string;
  formulaNote: string;
  isPartialEstimate: boolean;
  motivationTitle: string;
  motivationMessage: string;
  tone: "emerald" | "amber" | "rose";
}

function pickTier(stream: StreamType, percent: number): CollegeTier {
  const tiers = stream === "science_math" ? SCIENCE_MATH_TIERS : SCIENCE_BIO_TIERS;
  return tiers.find((t) => percent >= t.minPercent) ?? tiers[tiers.length - 1];
}

export function predictEndOfYearOutcome(params: {
  score: number;
  total: number;
  stream: StreamType;
  studentName?: string;
  testedSubjectsCount?: number;
  totalStreamSubjects?: number;
}): ForecastResult {
  const {
    score,
    total,
    stream,
    studentName,
    testedSubjectsCount = 1,
    totalStreamSubjects = 5,
  } = params;

  // Transparent exact percentage directly from actual student score (zero hidden inflation!)
  const rawPct = total > 0 ? (score / total) * 100 : 0;
  const currentProjectedPercent = Math.min(
    100,
    Math.max(0, Math.round(rawPct * 10) / 10)
  );
  const currentProjectedOutOf320 = Math.round(
    (currentProjectedPercent / 100) * 320
  );

  // Realistic modest gain if the student fixes their 3 weakest lessons (proportional to missed gap)
  const missedPct = Math.max(0, 100 - currentProjectedPercent);
  const realisticGain = Math.min(12, Math.round(missedPct * 0.35 * 10) / 10);
  const potentialProjectedPercent = Math.min(
    98,
    Math.round((currentProjectedPercent + realisticGain) * 10) / 10
  );
  const potentialProjectedOutOf320 = Math.round(
    (potentialProjectedPercent / 100) * 320
  );

  const currentTier = pickTier(stream, currentProjectedPercent);
  const potentialTier = pickTier(stream, potentialProjectedPercent);
  const firstName = (studentName || "يا بطل").split(" ")[0];
  const isPartialEstimate = testedSubjectsCount < totalStreamSubjects;

  const formulaNote =
    testedSubjectsCount === 1
      ? `تقدير مبدئي محسوب مباشرة من نسبتك الفعلية (${currentProjectedPercent}%) في مادة واحدة فقط — امتحن باقي مواد شعبتك لتقدير مجموعك الكلي بدقة.`
      : `محسوب بالمتوسط المرجّح بأوزان الوزارة (العربي ٨٠، باقي المواد ٦٠) في ${testedSubjectsCount} من أصل ${totalStreamSubjects} مواد (${currentProjectedPercent}% × 320 = ${currentProjectedOutOf320} درجة).`;

  if (currentProjectedPercent >= 88) {
    return {
      currentProjectedPercent,
      currentProjectedOutOf320,
      currentCollege: currentTier.college,
      currentTierLabel: currentTier.tierLabel,
      potentialProjectedPercent,
      potentialProjectedOutOf320,
      potentialCollege: potentialTier.college,
      formulaNote,
      isPartialEstimate,
      motivationTitle: `أداء ممتاز يا ${firstName} (${currentProjectedPercent}%)`,
      motivationMessage:
        "نسبتك الفعلية عالية، واللي هيفرق معاك دلوقتي هو تقفيل فخاخ الأسئلة الدقيقة في الدروس اللي غلطت فيها والاختبار على كل باب لوحده.",
      tone: "emerald",
    };
  }

  if (currentProjectedPercent >= 70) {
    return {
      currentProjectedPercent,
      currentProjectedOutOf320,
      currentCollege: currentTier.college,
      currentTierLabel: currentTier.tierLabel,
      potentialProjectedPercent,
      potentialProjectedOutOf320,
      potentialCollege: potentialTier.college,
      formulaNote,
      isPartialEstimate,
      motivationTitle: `مستوى جيد يا ${firstName} (${currentProjectedPercent}%) وتقدر ترفعه بسرعة`,
      motivationMessage:
        "بدل ما تعيد مذاكرة المنهج كله، ركّز على أضعف ٣ دروس طلعولك تحت عشان ترفع نسبتك بشكل حقيقي في إعادة القياس.",
      tone: "amber",
    };
  }

  return {
    currentProjectedPercent,
    currentProjectedOutOf320,
    currentCollege: currentTier.college,
    currentTierLabel: currentTier.tierLabel,
    potentialProjectedPercent,
    potentialProjectedOutOf320,
    potentialCollege: potentialTier.college,
    formulaNote,
    isPartialEstimate,
    motivationTitle: `خطوة ممتازة إنك قِست مستواك بدري يا ${firstName} (${currentProjectedPercent}%)`,
    motivationMessage:
      "الصراحة في القياس هي أول خطوة للعلاج. ابدأ بأول محطة علاجية مجاناً تحت، وبعد ما تفهم الفخاخ جرّب امتحان قياس جديد وشوف الفرق الفعلي في درجتك.",
    tone: "rose",
  };
}
