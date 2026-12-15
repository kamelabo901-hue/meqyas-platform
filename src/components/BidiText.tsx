"use client";

import React from "react";

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;
const ARABIC_LETTER_RE = /[\u0621-\u064A\u0671-\u06D3]/;

/**
 * Matches pure Latin/chemical/physics/bracketed segments and multi-term equations
 * embedded inside Arabic prose, while strictly leaving Arabic math expressions
 * (like `ص = هـ^(3س)` or `س = ن²`) untouched in RTL.
 *
 * Key cases handled:
 * - Multi-term equations with parenthesized RHS/LHS:
 *   `I = (10 - 4) / (4 + 1 + 1) = 1 A`
 *   `R₁ / R₂ = (L₁ / L₂)² = (A₂ / A₁)² = (r₂ / r₁)⁴`
 *   `H₂(g) + I₂(g) ⇌ 2HI(g)`
 * - Signed parenthesized numbers: `(+6)`, `(-2)`, `(+3)`, `(-1)`
 * - Electron configs & brackets: `[Ar] 3d⁹`, `[Ar] 4s¹ 3d¹⁰`, `[H₃O⁺]`
 * - Atomic numbers & ions: `₂₉Cu²⁺`, `CO₂`, `SO₂`, `CH₄`, `2Fe₂O₃·3H₂O`
 * - Units & values: `220V`, `0.4T`, `100√2 V`, `50Hz`, `10⁻¹⁴`
 */
const UNITS = "cm|mm|m\\/s|m|kg|g|Ω|V|A|W|T|Hz|Wb|K|°C|M|mol|C|J|N|eV|Pa|L";

const ATOM =
  `(?:\\([^()\\u0600-\\u06FF]+\\)(?:[¹²³⁰-⁹⁺⁻]+)?|\\[[^\\[\\]\\u0600-\\u06FF]+\\](?:[¹²³⁰-⁹⁺⁻]+)?|(?:[+\\-±√]?[₀-₉¹²³⁰-⁹]+|[+\\-±√]?\\d+(?:\\.\\d+)?\\s*)?[A-Za-zΔλμρσητΩπ][A-Za-z0-9₀-₉¹²³⁰-⁹⁺⁻·_/^=<>±√Ωπ°%:'"-]*(?:\\([^()\\u0600-\\u06FF]+\\)(?:[¹²³⁰-⁹⁺⁻]+)?)?|[+\\-±√]?\\d+(?:\\.\\d+)?(?:[¹²³⁰-⁹⁺⁻]+)?(?:\\([^()\\u0600-\\u06FF]+\\))?(?:\\s*(?:${UNITS})(?![A-Za-z]))?)`;

const OP = "(?:->|<=|>=|!=|[+\\-×÷=<>⇌→•·/])";

const LTR_SEGMENT_RE = new RegExp(
  `(?!\\s)(?:` +
    // 1. Electron config like [Ar] 4s¹ 3d¹⁰
    `\\[[^\\[\\]\\u0600-\\u06FF]*[A-Za-zΔλμρσητΩπ][^\\[\\]\\u0600-\\u06FF]*\\](?:\\s*(?:[0-9]+[spdf][¹²³⁰-⁹0-9]*|\\([^()\\u0600-\\u06FF]+\\)))*` +
    `|` +
    // 2. Full equation or formula starting with a Latin/symbol/number atom + optional chained operators & atoms
    `(?:[₀-₉¹²³⁰-⁹]+|\\d+(?:\\.\\d+)?\\s*)?[A-Za-zΔλμρσητΩπ][A-Za-z0-9₀-₉¹²³⁰-⁹⁺⁻·_/^=<>±√Ωπ°%:'"-]*(?:\\([^()\\u0600-\\u06FF]+\\)(?:[¹²³⁰-⁹⁺⁻]+)?)?(?:\\s*${OP}\\s*${ATOM})*` +
    `|` +
    // 3. Parenthesized signed number or formula/symbol like (+6), (-2), (I), (NH₃), (Fe₃C), (pH = 4), (V ÷ I)
    `\\([^()\\u0600-\\u06FF]*(?:[A-Za-zΔλμρσητΩπ]|[+\\-]\\d|\\d\\s*[+\\-×÷/=]\\s*\\d)[^()\\u0600-\\u06FF]*\\)(?:[¹²³⁰-⁹⁺⁻]+)?(?:\\s*${OP}\\s*${ATOM})*` +
    `|` +
    // 4. Numeric coordinate pairs & intervals like (2، 0), (3, 4), [0، 3], [-1, 5]
    `[\\(\\[]\\s*[+\\-]?\\d+(?:\\.\\d+)?(?:/\\d+)?\\s*[،,]\\s*[+\\-]?\\d+(?:\\.\\d+)?(?:/\\d+)?\\s*[\\)\\]]` +
    `|` +
    // 5. Standalone numeric measurement with unit like 20cm, 5m/s, 0.4T, 220V, 1.6×10⁻¹⁹ C
    `[+\\-]?\\d+(?:\\.\\d+)?(?:[¹²³⁰-⁹⁺⁻]+)?\\s*(?:${UNITS})\\b` +
    `|` +
    // 6. Standalone negative number or negative fraction inside Arabic math like س = -1 or -3/4
    `(?<=\\s|=|^|\\(|\\[)-\\d+(?:\\.\\d+)?(?:/\\d+(?:\\.\\d+)?)?(?=\\s|[،؛.؟!,\\)\\]]|$)` +
  `)`,
  "g"
);

const LTR_ISOLATE_STYLE: React.CSSProperties = {
  direction: "ltr",
  unicodeBidi: "isolate",
};

export function splitBidiSegments(
  text: string
): Array<{ text: string; ltr: boolean }> {
  if (!text) return [];

  // Pure non-Arabic text (formulas, English sentences, negative numbers, units) -> isolate whole string LTR
  if (!ARABIC_CHAR_RE.test(text)) {
    return [{ text, ltr: true }];
  }

  const result: Array<{ text: string; ltr: boolean }> = [];
  let lastIdx = 0;

  for (const match of text.matchAll(LTR_SEGMENT_RE)) {
    const start = match.index ?? 0;
    let raw = match[0];

    // Trim trailing punctuation/spaces that belong to surrounding Arabic sentence
    let trailing = "";
    while (raw.length > 1 && /[\s،؛.؟!,:]$/.test(raw)) {
      trailing = raw[raw.length - 1] + trailing;
      raw = raw.slice(0, -1);
    }

    // Balance unmatched trailing ')' if '(' wasn't inside this match
    let openCount = (raw.match(/\(/g) || []).length;
    let closeCount = (raw.match(/\)/g) || []).length;
    while (closeCount > openCount && raw.endsWith(")")) {
      trailing = ")" + trailing;
      raw = raw.slice(0, -1);
      closeCount--;
    }

    if (start > lastIdx) {
      result.push({ text: text.slice(lastIdx, start), ltr: false });
    }

    if (raw && !ARABIC_LETTER_RE.test(raw)) {
      result.push({ text: raw.replace(/،/g, ", "), ltr: true });
    } else if (raw) {
      result.push({ text: raw, ltr: false });
    }

    if (trailing) {
      result.push({ text: trailing, ltr: false });
    }

    lastIdx = start + match[0].length;
  }

  if (lastIdx < text.length) {
    result.push({ text: text.slice(lastIdx), ltr: false });
  }

  return result;
}

const SUBSCRIPT_RE =
  /([A-Za-zΩΔλμρσητπ]+)_([A-Za-z0-9\u0600-\u06FF]+)/g;

function renderFormattedText(text: string): React.ReactNode {
  if (!text.includes("_")) return text;
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(SUBSCRIPT_RE)) {
    const start = m.index ?? 0;
    if (start > last) parts.push(text.slice(last, start));
    parts.push(
      <React.Fragment key={start}>
        {m[1]}
        <sub className="text-[0.72em] font-bold align-baseline relative top-[0.2em]">
          {m[2]}
        </sub>
      </React.Fragment>
    );
    last = start + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.length > 0 ? parts : text;
}

export default function BidiText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  if (!text) return null;

  const segments = splitBidiSegments(text);

  if (segments.length === 1 && segments[0].ltr) {
    const isShortAtomic =
      segments[0].text.length <= 14 && !segments[0].text.includes(" ");
    return (
      <span
        dir="ltr"
        style={LTR_ISOLATE_STYLE}
        className={`${isShortAtomic ? "whitespace-nowrap" : ""} ${
          className || ""
        }`.trim()}
      >
        {renderFormattedText(segments[0].text)}
      </span>
    );
  }

  return (
    <span className={className}>
      {segments.map((seg, i) => {
        if (!seg.ltr) {
          return (
            <React.Fragment key={i}>
              {renderFormattedText(seg.text.replace(/\s*->\s*/g, " ← "))}
            </React.Fragment>
          );
        }
        const isShortAtomic =
          (seg.text.length <= 14 && !seg.text.includes(" ")) ||
          (seg.text.length <= 44 && /[=×÷]/.test(seg.text));
        return (
          <span
            key={i}
            dir="ltr"
            style={LTR_ISOLATE_STYLE}
            className={isShortAtomic ? "whitespace-nowrap" : undefined}
          >
            {renderFormattedText(seg.text.replace(/\s*->\s*/g, " → "))}
          </span>
        );
      })}
    </span>
  );
}
