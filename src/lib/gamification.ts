"use client";

export interface GamificationState {
  xp: number;
  streakDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  soundEnabled: boolean;
  dailyTrapSolvedDate?: string;
}

const GAMI_KEY = "meqyas_gamification_v1";

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function yesterdayStr(): string {
  const d = new Date(Date.now() - 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

const DEFAULT_STATE: GamificationState = {
  xp: 0,
  streakDays: 0,
  lastActiveDate: "",
  soundEnabled: true,
};

export function getGamificationState(): GamificationState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(GAMI_KEY);
    if (!raw) return DEFAULT_STATE;
    return { ...DEFAULT_STATE, ...(JSON.parse(raw) as Partial<GamificationState>) };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveGamificationState(state: GamificationState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GAMI_KEY, JSON.stringify(state));
    window.dispatchEvent(new Event("meqyas-gami-update"));
  } catch {
    // ignore
  }
}

export function awardXp(amount: number): GamificationState {
  const cur = getGamificationState();
  const today = todayStr();
  let nextStreak = cur.streakDays;

  if (cur.lastActiveDate !== today) {
    if (cur.lastActiveDate === yesterdayStr()) {
      nextStreak = Math.max(1, cur.streakDays + 1);
    } else {
      nextStreak = Math.max(1, cur.streakDays === 0 ? 1 : 1);
    }
  }

  const next: GamificationState = {
    ...cur,
    xp: cur.xp + amount,
    streakDays: nextStreak,
    lastActiveDate: today,
  };
  saveGamificationState(next);
  return next;
}

export function toggleSoundEnabled(): boolean {
  const cur = getGamificationState();
  const next = { ...cur, soundEnabled: !cur.soundEnabled };
  saveGamificationState(next);
  return next.soundEnabled;
}

export function getStudentRankTitle(xp: number): string {
  if (xp >= 1500) return "بطل المحافظة ⭐";
  if (xp >= 800) return "منافس المحافظة ⚡";
  if (xp >= 400) return "صياد التريكات 🔥";
  if (xp >= 150) return "مكتشف الثغرات 🔍";
  return "بداية القياس 🎯";
}

// Crisp zero-dependency Web Audio API Duolingo-style sound effects
function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const gami = getGamificationState();
  if (!gami.soundEnabled) return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  try {
    return new Ctx();
  } catch {
    return null;
  }
}

export function playCorrectSound(): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(587.33, now); // D5
  osc.frequency.setValueAtTime(880, now + 0.08); // A5
  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.3);
}

export function playWrongSound(): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.linearRampToValueAtTime(175, now + 0.18);
  gain.gain.setValueAtTime(0.11, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.24);
}

export function playCelebrationSound(): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
  notes.forEach((freq, i) => {
    const start = ctx.currentTime + i * 0.09;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.11, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.3);
  });
}
