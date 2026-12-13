"use client";

import { SubjectId } from "@/types/platform";

export interface SavedMistake {
  questionId: string;
  subject: SubjectId;
  lessonId: string;
  chosenOption: number;
  correctOption: number;
  status?: "wrong" | "skipped";
  createdAt: string;
  mastered?: boolean;
  masteredAt?: string;
}

const MISTAKES_KEY = "meqyas_mistakes_v1";

function readAll(): SavedMistake[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(MISTAKES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedMistake[]) : [];
  } catch {
    return [];
  }
}

function writeAll(list: SavedMistake[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MISTAKES_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export function getAllMistakes(): SavedMistake[] {
  return readAll();
}

export function getActiveMistakes(subject?: SubjectId): SavedMistake[] {
  return readAll().filter(
    (m) => !m.mastered && (!subject || m.subject === subject)
  );
}

export function getMasteredMistakes(subject?: SubjectId): SavedMistake[] {
  return readAll().filter(
    (m) => Boolean(m.mastered) && (!subject || m.subject === subject)
  );
}

export function recordMistakesBatch(
  items: Array<{
    questionId: string;
    subject: SubjectId;
    lessonId: string;
    chosenOption: number;
    correctOption: number;
    status?: "wrong" | "skipped";
  }>
): void {
  if (items.length === 0) return;
  const existing = readAll();
  const map = new Map<string, SavedMistake>();
  for (const m of existing) {
    map.set(m.questionId, m);
  }
  const now = new Date().toISOString();
  for (const item of items) {
    map.set(item.questionId, {
      questionId: item.questionId,
      subject: item.subject,
      lessonId: item.lessonId,
      chosenOption: item.chosenOption,
      correctOption: item.correctOption,
      status: item.status ?? (item.chosenOption < 0 ? "skipped" : "wrong"),
      createdAt: now,
      mastered: false,
    });
  }
  const next = Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  writeAll(next);
}

export function markMistakeMastered(questionId: string): void {
  const list = readAll();
  const target = list.find((m) => m.questionId === questionId);
  if (target) {
    target.mastered = true;
    target.masteredAt = new Date().toISOString();
    writeAll(list);
  }
}
