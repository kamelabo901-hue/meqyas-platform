import { StreamType } from "@/types/platform";

export interface CollegeTier {
  minPercent: number;
  college: string;
  tierLabel: string;
}

const SCIENCE_BIO_TIERS: CollegeTier[] = [
  { minPercent: 92, college: "كلية الطب البشري (حكومي)", tierLabel: "قمة علمي علوم" },
  { minPercent: 90, college: "طب الأسنان أو العلاج الطبيعي", tierLabel: "كليات القمة الطبية" },
  { minPercent: 88, college: "كلية الصيدلة (حكومي)", tierLabel: "كليات القمة الطبية" },
  { minPercent: 84, college: "الطب البيطري أو الحاسبات والذكاء الاصطناعي", tierLabel: "كليات مميزة" },
  { minPercent: 78, college: "كلية العلوم أو التمريض أو الألسن", tierLabel: "مستوى جيد جداً" },
  { minPercent: 70, college: "الزراعة أو التجارة أو التربية", tierLabel: "مستوى متوسط" },
  { minPercent: 0, college: "المعاهد العليا أو التجارة انتساب", tierLabel: "يحتاج خطة إنقاذ سريعة" },
];

const SCIENCE_MATH_TIERS: CollegeTier[] = [
  { minPercent: 89, college: "هندسة البترول أو هندسة القاهرة / عين شمس", tierLabel: "قمة علمي رياضة" },
  { minPercent: 84, college: "كلية الهندسة (حكومي)", tierLabel: "كليات القمة الهندسية" },
  { minPercent: 79, college: "الحاسبات والذكاء الاصطناعي (رياضة)", tierLabel: "كليات التكنولوجيا" },
  { minPercent: 73, college: "التخطيط العمراني أو الفنون التطبيقية أو العلوم", tierLabel: "كليات مميزة" },
  { minPercent: 66, college: "التجارة أو التربية أو الألسن", tierLabel: "مستوى متوسط" },
  { minPercent: 0, college: "المعاهد الهندسية العليا أو التجارة انتساب", tierLabel: "يحتاج خطة إنقاذ سريعة" },
];

export interface ForecastResult {
  currentProjectedPercent: number;
  currentProjectedOutOf320: number;
  currentCollege: string;
  currentTierLabel: string;
  potentialProjectedPercent: number;
  potentialProjectedOutOf320: number;
  potentialCollege: string;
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
}): ForecastResult {
  const { score, total, stream, studentName } = params;
  const rawPct = total > 0 ? (score / total) * 100 : 0;

  // Realistic projected end-of-year percentage (accounts for diagnostic exam being harder/tricky)
  const currentProjectedPercent = Math.min(
    98.5,
    Math.max(54, Math.round((rawPct * 0.72 + 25.5) * 10) / 10)
  );
  const currentProjectedOutOf320 = Math.round(
    (currentProjectedPercent / 100) * 320
  );

  // Realistic jump after mastering the 3 weakest lessons (+9% to +15% capped at 97.5%)
  const boost = rawPct < 60 ? 14 : rawPct < 80 ? 10.5 : 5.5;
  const potentialProjectedPercent = Math.min(
    97.5,
    Math.round((currentProjectedPercent + boost) * 10) / 10
  );
  const potentialProjectedOutOf320 = Math.round(
    (potentialProjectedPercent / 100) * 320
  );

  const currentTier = pickTier(stream, currentProjectedPercent);
  const potentialTier = pickTier(stream, potentialProjectedPercent);
  const firstName = (studentName || "يا بطل").split(" ")[0];

  if (currentProjectedPercent >= 89) {
    return {
      currentProjectedPercent,
      currentProjectedOutOf320,
      currentCollege: currentTier.college,
      currentTierLabel: currentTier.tierLabel,
      potentialProjectedPercent,
      potentialProjectedOutOf320,
      potentialCollege: potentialTier.college,
      motivationTitle: `ما شاء الله عليك يا ${firstName}.. إنت في منطقة القمة!`,
      motivationMessage:
        "مستواك قوي جداً ومبشّر، بس أوائل الجمهورية بيفرقوا عن غيرهم بنص درجة في التريكات! قفّل الـ ٣ دروس اللي طلعولك تحت عشان تضمن أعلى كلية في تنسيقك وإنت مطمن.",
      tone: "emerald",
    };
  }

  if (currentProjectedPercent >= 76) {
    return {
      currentProjectedPercent,
      currentProjectedOutOf320,
      currentCollege: currentTier.college,
      currentTierLabel: currentTier.tierLabel,
      potentialProjectedPercent,
      potentialProjectedOutOf320,
      potentialCollege: potentialTier.college,
      motivationTitle: `متقلقش يا ${firstName}.. إنت قريب جداً من حلمك!`,
      motivationMessage:
        "لسه قدامك وقت كافي جداً تلحق نفسك وتطلع لكلية أحلامك. الفرق بين مجموعك دلوقتي وكليات القمة مش ساعات مذاكرة زيادة — الفرق بس إنك تعالج الـ ٣ دروس اللي بيسحبوا درجاتك تحت دول!",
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
    motivationTitle: `متقلقش خالص يا ${firstName}.. لسه فيه وقت تلحق نفسك وتقلب النتيجة!`,
    motivationMessage:
      "طلاب كتير بدأوا بمستوى أقل من كده وقفلوا آخر السنة لأنهم عرفوا نقط ضعفهم بدري بدل ما يضيعوا وقتهم. أهم خطوة عملتها إنك عرفت الـ ٣ دروس اللي واقع فيهم النهارده — ابدأ بأول درس مجاناً دلوقتي وهتشوف مستواك بيتغير في ١٠ دقايق!",
    tone: "rose",
  };
}
