export type ContestStatus = "upcoming" | "live" | "ended";
export type ContestAccessMode = "open_free" | "vip_only";

export interface ContestPrizeTier {
  rankLabel: string;
  reward: string;
  highlight?: boolean;
}

export interface ContestConfig {
  id: string;
  title: string;
  dateISO: string;
  dateLabelArabic: string;
  status: ContestStatus;
  accessMode: ContestAccessMode;
  durationMinutes: number;
  questionCount: number;
  prizes: ContestPrizeTier[];
  prizesNote: string;
  endedNotice: string;
}

export const CONTEST_CONFIG: ContestConfig = {
  id: "meqyas-jan-2027",
  title: "تحدي مِقياس الكبير — دفعة 2027",
  dateISO: "2027-01-15T20:00:00+02:00",
  dateLabelArabic: "الجمعة ١٥ يناير ٢٠٢٧ — الساعة ٨:٠٠ مساءً بتوقيت القاهرة",
  status: "upcoming",
  accessMode: "open_free",
  durationMinutes: 30,
  questionCount: 25,
  prizes: [
    {
      rankLabel: "المركز الأول 🥇",
      reward: "500 ج.م كاش + 3 شهور VIP",
      highlight: true,
    },
    {
      rankLabel: "المركز الثاني 🥈",
      reward: "300 ج.م كاش + 3 شهور VIP",
      highlight: true,
    },
    {
      rankLabel: "المركز الثالث 🥉",
      reward: "200 ج.م كاش + 3 شهور VIP",
      highlight: true,
    },
    {
      rankLabel: "المراكز ٤ إلى ١٠",
      reward: "شهر VIP مجاناً",
    },
  ],
  prizesNote: "قيمة الجوائز قابلة للزيادة مع زيادة عدد المشاركين.",
  endedNotice:
    "انتهى وقت المسابقة الحالية — جاري مراجعة نتائج الأوائل والتواصل مع الفائزين خلال ٤٨ ساعة.",
};
