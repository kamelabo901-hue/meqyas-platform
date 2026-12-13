"use client";

import React from "react";

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;

/**
 * Matches pure Latin/chemical/physics/bracketed segments embedded inside Arabic prose,
 * while strictly leaving Arabic math expressions (like `ص = هـ^(3س)` or `س = ن²`) untouched in RTL:
 *
 * Examples matched:
 * - Equations: `H₂(g) + I₂(g) ⇌ 2HI(g)`, `N₂(g) + 3H₂(g) ⇌ 2NH₃(g), ΔH < 0`, `EMF_max = N·B·A·(2πf)`
 * - Electron configs & brackets: `[Ar] 3d⁹`, `[Ar] 4s¹ 3d¹⁰`, `[H₃O⁺]`
 * - Parenthesized symbols/states/formulas: `(I)`, `(H)`, `(A)`, `(s)`, `(l)`, `(g)`, `(aq)`, `(NH₃)`, `(Fe₃C)`, `(R₁ ÷ R₂)`
 * - Atomic numbers / ions / formulas: `₂₉Cu²⁺`, `CO₂`, `SO₂`, `CH₄`, `Fe₃O₄`, `H₂SO₄`, `Al(OH)₃`, `Mn²⁺`
 * - Units & values: `220V`, `0.4T`, `100√2 V`, `50Hz`, `10⁻¹⁴`
 */
const LTR_SEGMENT_RE =
  /(\[[^\[\]\u0600-\u06FF]*[A-Za-zΔλμρσητΩπ][^\[\]\u0600-\u06FF]*\](?:\s*(?:[0-9]+[spdf][¹²³⁰-⁹0-9]*|\([^()\u0600-\u06FF]+\)))*|\([^()\u0600-\u06FF]*[A-Za-zΔλμρσητΩπ][^()\u0600-\u06FF]*\)|(?:[₀-₉¹²³⁰-⁹]+|\d+(?:\.\d+)?\s*)?[A-Za-zΔλμρσητΩπ][A-Za-z0-9₀-₉¹²³⁰-⁹⁺⁻·_/^()=<>±√Ωπ°%:'"-]*(?:\s*(?:[+\-×÷=<>⇌→•·/]|(?:\([^()\u0600-\u06FF]+\)))\s*(?:[₀-₉¹²³⁰-⁹]+|\d+(?:\.\d+)?\s*)?[A-Za-z0-9ΔλμρσητΩπ₀-₉¹²³⁰-⁹⁺⁻·_/^()=<>±√Ωπ°%:'"-]+)*|\d+(?:\.\d+)?\s*(?:cm|mm|m\/s|m|kg|g|Ω|V|A|W|T|Hz|Wb|K|°C|M|mol)\b)/g;

const LTR_ISOLATE_STYLE: React.CSSProperties = {
  direction: "ltr",
  unicodeBidi: "isolate",
};

export function splitBidiSegments(
  text: string
): Array<{ text: string; ltr: boolean }> {
  if (!text) return [];

  // Pure non-Arabic text (formulas, English sentences, units) -> isolate whole string LTR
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
    const openCount = (raw.match(/\(/g) || []).length;
    const closeCount = (raw.match(/\)/g) || []).length;
    if (closeCount > openCount && raw.endsWith(")")) {
      trailing = ")" + trailing;
      raw = raw.slice(0, -1);
    }

    if (start > lastIdx) {
      result.push({ text: text.slice(lastIdx, start), ltr: false });
    }

    if (raw && !ARABIC_CHAR_RE.test(raw)) {
      result.push({ text: raw, ltr: true });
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
        {segments[0].text}
      </span>
    );
  }

  return (
    <span className={className}>
      {segments.map((seg, i) => {
        if (!seg.ltr) {
          return <React.Fragment key={i}>{seg.text}</React.Fragment>;
        }
        // Prevent single chemical tokens like 2NH₃(g) or -2 from breaking across lines,
        // while keeping long multi-term equations regular inline so they wrap naturally.
        const isShortAtomic = seg.text.length <= 14 && !seg.text.includes(" ");
        return (
          <span
            key={i}
            dir="ltr"
            style={LTR_ISOLATE_STYLE}
            className={isShortAtomic ? "whitespace-nowrap" : undefined}
          >
            {seg.text}
          </span>
        );
      })}
    </span>
  );
}
