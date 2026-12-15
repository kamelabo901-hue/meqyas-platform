export type StreamType = "science_bio" | "science_math";

export type SubjectId =
  | "physics"
  | "chemistry"
  | "arabic"
  | "english"
  | "math"
  | "biology";

export interface SummaryCard {
  id: string;
  title: string;
  rule: string;
  examTrap: string;
  quickKey: string;
}

export interface ArabicLabExercise {
  sentence: string;
  targetWord: string;
  question: string;
  options: string[];
  correctIndex: number;
  hint: string;
}

export interface Lesson {
  id: string;
  subjectId: SubjectId;
  chapterTitle: string;
  title: string;
  shortDesc: string;
  teacherName: string;
  videoTitle: string;
  youtubeId: string;
  startSeconds: number;
  endSeconds: number;
  phetUrl?: string;
  phetTip?: string;
  arabicLab?: ArabicLabExercise;
  summaryCards: SummaryCard[];
}

export type QuestionDiagramType =
  | "parallel_resistors_3_6"
  | "three_parallel_12"
  | "short_circuit_wire"
  | "closed_circuit_rheostat"
  | "kirchhoff_junction"
  | "kirchhoff_branch_ab"
  | "two_wires_neutral"
  | "rlc_series_circuit"
  | "catalyst_energy_graph"
  | "wire_stretch_compare"
  | "vi_graph_wires"
  | "battery_vi_graph"
  | "faraday_flux_graph"
  | "photoelectric_ke_graph"
  | "chem_equilibrium_graph"
  | "chem_titration_ph_curve";

export interface Question {
  id: string;
  subjectId: SubjectId;
  lessonId: string;
  phase: "diagnostic" | "remedial";
  difficulty: "easy" | "medium" | "hard" | "trap";
  text: string;
  diagram?: QuestionDiagramType;
  /** Optional screenshot-style image of the original question (path under /public or https URL) */
  imageUrl?: string;
  /** Optional source label shown under the image, e.g. "نموذج استرشادي 2026" */
  sourceLabel?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface SubjectMeta {
  id: SubjectId;
  name: string;
  tagline: string;
  streams: StreamType[];
  available: boolean;
  chapterBadge: string;
  durationMinutes: number;
  questionCount: number;
  accentColor: string;
}

export interface LessonDiagnosis {
  lessonId: string;
  lessonTitle: string;
  chapterTitle: string;
  correct: number;
  total: number;
  percentage: number;
  remedialCompleted?: boolean;
  remedialScore?: number;
  remedialTotal?: number;
}

export interface StudentProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  governorate: string;
  stream: StreamType;
  isPremium: boolean;
  pin?: string;
  activeSessionToken?: string;
  referralCode?: string;
  referredBy?: string;
  successfulReferrals?: number;
  vipExpiresAt?: string;
  trialUsed?: boolean;
  createdAt: string;
}

export interface ReferralRecord {
  id: string;
  referrerCode: string;
  refereeStudentId: string;
  refereeName: string;
  refereePhone: string;
  createdAt: string;
}

export interface DuelSnapshot {
  attemptId: string;
  challengerName: string;
  governorate: string;
  subjectId: SubjectId;
  score: number;
  total: number;
  timeTakenSeconds: number;
  questionIds: string[];
}

export interface ExamAttempt {
  id: string;
  studentId?: string;
  studentName: string;
  governorate: string;
  stream: StreamType;
  subjectId: SubjectId;
  score: number;
  total: number;
  timeTakenSeconds: number;
  questionIds?: string[];
  duelAgainst?: DuelSnapshot;
  answers: Record<string, number>;
  lessonBreakdown: LessonDiagnosis[];
  weakestThreeLessonIds: string[];
  createdAt: string;
}

export interface PaymentRequest {
  id: string;
  studentId: string;
  studentName: string;
  phone: string;
  governorate: string;
  method: "vodafone_cash" | "instapay";
  senderReference: string;
  planName: string;
  amountEgp: number;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}
