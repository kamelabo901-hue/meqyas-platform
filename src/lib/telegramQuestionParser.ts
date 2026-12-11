import { Question, SubjectId } from "@/types/platform";

const LETTER_MAP: Record<string, number> = {
  أ: 0,
  ا: 0,
  a: 0,
  A: 0,
  "1": 0,
  "١": 0,
  ب: 1,
  b: 1,
  B: 1,
  "2": 1,
  "٢": 1,
  ج: 2,
  c: 2,
  C: 2,
  "3": 2,
  "٣": 2,
  د: 3,
  d: 3,
  D: 3,
  "4": 3,
  "٤": 3,
};

/**
 * Parses plain Arabic MCQ blocks copied from Telegram / Word / PDFs.
 * Format per block (separated by blank line):
 *   1) Question line
 *   2) 4 option lines (mark correct option with * at end, OR add line "الإجابة: ب")
 *   3) Optional line starting with "الشرح:" or "التفسير:"
 */
export function parseTelegramMcqText(params: {
  rawText: string;
  subjectId: SubjectId;
  lessonId: string;
  phase: "diagnostic" | "remedial";
}): Question[] {
  const { rawText, subjectId, lessonId, phase } = params;
  const blocks = rawText
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  const results: Question[] = [];

  blocks.forEach((block, idx) => {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 5) return;

    const qText = lines[0].replace(/^(س\s*\d+|[\d١-٩]+)\s*[:.\-\)]\s*/, "").trim();
    const options: string[] = [];
    let correctIndex = 0;
    let explanation = "راجع قاعدة الدرس في كروت الملخص التفاعلي.";

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];

      const ansMatch = line.match(/^(?:الإجابة|الاجابة|الحل|ج)\s*[:\-]\s*(.+)$/i);
      if (ansMatch && options.length >= 4) {
        const token = ansMatch[1].trim().charAt(0);
        if (LETTER_MAP[token] !== undefined) {
          correctIndex = LETTER_MAP[token];
        }
        continue;
      }

      const expMatch = line.match(/^(?:الشرح|التفسير|السبب)\s*[:\-]\s*(.+)$/i);
      if (expMatch) {
        explanation = expMatch[1].trim();
        continue;
      }

      if (options.length < 4) {
        let cleaned = line
          .replace(/^(?:[أابجدABCD1-4١-٤])\s*[\)\-\.:]\s*/i, "")
          .trim();
        if (cleaned.includes("*") || cleaned.includes("✓") || cleaned.includes("✅")) {
          correctIndex = options.length;
          cleaned = cleaned.replace(/[\*✓✅]/g, "").trim();
        }
        options.push(cleaned);
      }
    }

    if (qText && options.length === 4) {
      results.push({
        id: `tg-${Date.now()}-${idx}`,
        subjectId,
        lessonId,
        phase,
        difficulty: "medium",
        text: qText,
        options,
        correctIndex,
        explanation,
      });
    }
  });

  return results;
}
