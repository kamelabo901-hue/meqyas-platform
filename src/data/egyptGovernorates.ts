export interface GovernorateSeed {
  name: string;
  baseParticipants: Record<"physics" | "chemistry" | "arabic", number>;
  meanScoreOutOf20: number;
}

// 27 Egyptian Governorates with realistic cohort distributions
// Some are intentionally >= 50 (shows Governorate rank immediately)
// and smaller ones < 50 (demonstrates the smart Republic fallback + Viral Unlock loop!)
export const EGYPT_GOVERNORATES: GovernorateSeed[] = [
  { name: "القاهرة", baseParticipants: { physics: 312, chemistry: 274, arabic: 389 }, meanScoreOutOf20: 12.6 },
  { name: "الجيزة", baseParticipants: { physics: 248, chemistry: 215, arabic: 290 }, meanScoreOutOf20: 12.2 },
  { name: "الإسكندرية", baseParticipants: { physics: 194, chemistry: 168, arabic: 221 }, meanScoreOutOf20: 12.5 },
  { name: "الدقهلية", baseParticipants: { physics: 176, chemistry: 159, arabic: 205 }, meanScoreOutOf20: 13.1 },
  { name: "الشرقية", baseParticipants: { physics: 152, chemistry: 138, arabic: 184 }, meanScoreOutOf20: 12.4 },
  { name: "الغربية", baseParticipants: { physics: 128, chemistry: 114, arabic: 149 }, meanScoreOutOf20: 12.8 },
  { name: "المنوفية", baseParticipants: { physics: 134, chemistry: 121, arabic: 160 }, meanScoreOutOf20: 13.0 },
  { name: "القليوبية", baseParticipants: { physics: 118, chemistry: 102, arabic: 141 }, meanScoreOutOf20: 12.1 },
  { name: "البحيرة", baseParticipants: { physics: 109, chemistry: 96, arabic: 132 }, meanScoreOutOf20: 12.3 },
  { name: "أسيوط", baseParticipants: { physics: 95, chemistry: 88, arabic: 116 }, meanScoreOutOf20: 12.4 },
  { name: "المنيا", baseParticipants: { physics: 87, chemistry: 79, arabic: 104 }, meanScoreOutOf20: 12.0 },
  { name: "سوهاج", baseParticipants: { physics: 76, chemistry: 68, arabic: 92 }, meanScoreOutOf20: 11.9 },
  { name: "كفر الشيخ", baseParticipants: { physics: 72, chemistry: 64, arabic: 88 }, meanScoreOutOf20: 12.5 },
  { name: "بني سويف", baseParticipants: { physics: 58, chemistry: 52, arabic: 71 }, meanScoreOutOf20: 11.8 },
  { name: "قنا", baseParticipants: { physics: 54, chemistry: 47, arabic: 66 }, meanScoreOutOf20: 11.9 },
  { name: "الفيوم", baseParticipants: { physics: 38, chemistry: 31, arabic: 46 }, meanScoreOutOf20: 11.7 },
  { name: "دمياط", baseParticipants: { physics: 41, chemistry: 36, arabic: 53 }, meanScoreOutOf20: 12.7 },
  { name: "الإسماعيلية", baseParticipants: { physics: 34, chemistry: 29, arabic: 42 }, meanScoreOutOf20: 12.2 },
  { name: "بورسعيد", baseParticipants: { physics: 32, chemistry: 27, arabic: 39 }, meanScoreOutOf20: 12.6 },
  { name: "السويس", baseParticipants: { physics: 29, chemistry: 24, arabic: 35 }, meanScoreOutOf20: 12.1 },
  { name: "الأقصر", baseParticipants: { physics: 27, chemistry: 22, arabic: 34 }, meanScoreOutOf20: 11.8 },
  { name: "أسوان", baseParticipants: { physics: 25, chemistry: 21, arabic: 31 }, meanScoreOutOf20: 11.9 },
  { name: "البحر الأحمر", baseParticipants: { physics: 16, chemistry: 14, arabic: 21 }, meanScoreOutOf20: 12.0 },
  { name: "مطروح", baseParticipants: { physics: 14, chemistry: 11, arabic: 18 }, meanScoreOutOf20: 11.5 },
  { name: "الوادي الجديد", baseParticipants: { physics: 12, chemistry: 10, arabic: 16 }, meanScoreOutOf20: 11.8 },
  { name: "شمال سيناء", baseParticipants: { physics: 15, chemistry: 12, arabic: 19 }, meanScoreOutOf20: 11.6 },
  { name: "جنوب سيناء", baseParticipants: { physics: 9, chemistry: 8, arabic: 13 }, meanScoreOutOf20: 11.9 },
];

export const GOVERNORATE_UNLOCK_THRESHOLD = 50;
