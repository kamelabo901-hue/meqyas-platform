"use client";

import React from "react";

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;

/**
 * Matches pure Latin/chemical/math tokens embedded inside Arabic prose:
 * - Parenthesized formulas/units: (Fe₃O₄), (H₂SO₄), (R₁ ÷ R₂), (ΔH < 0)
 * - Chemical & physics formulas with digits/subscripts/superscripts/charges/operators:
 *   Fe₃O₄, H₂, H₂SO₄, Al(OH)₃, Mn²⁺, Cu²⁺, NH₃(g), 2NH₃(g), 10⁻¹⁴, 220V, 0.4T, 100√2 V, R_g, EMF_max
 */
const INLINE_FORMULA_RE =
  /(\([^()\u0600-\u06FF]{2,}\)|(?:\d+\s*)?[A-Za-zΔλμρσητΩπ][A-Za-z0-9₀-₉⁰-⁹⁺⁻·_/^()=<>±√Ωπ°%:-]*(?:\s*[+\-×÷=<>⇌→]+\s*[A-Za-z0-9₀-₉⁰-⁹⁺⁻·_/^()Ωπ°%]+)*|\d+(?:\.\d+)?\s*(?:cm|mm|m\/s|m|kg|g|Ω|V|A|W|T|Hz|Wb|K|°C|M|mol)\b)/g;

/**
 * Renders text safely in RTL Arabic science/math exams:
 * - Pure non-Arabic text (e.g. "Wb / (A·m)", "4 R₀") renders strictly LTR.
 * - Arabic prose containing chemical formulas (Fe₃O₄, H₂, H₂SO₄) or physics expressions
 *   isolates each formula token in <bdi dir="ltr"> so digits/subscripts never flip order.
 */
export default function MathOptionText({ text }: { text: string }) {
  if (!text) return null;

  if (!ARABIC_CHAR_RE.test(text)) {
    return (
      <span dir="ltr" className="inline-block text-left font-bold">
        {text}
      </span>
    );
  }

  const parts = text.split(INLINE_FORMULA_RE);
  if (parts.length === 1) {
    return <>{text}</>;
  }

  return (
    <>
      {parts.map((part, i) => {
        if (!part) return null;
        if (
          !ARABIC_CHAR_RE.test(part) &&
          /[A-Za-z0-9ΔλμρσητΩπ₀-₉⁰-⁹]/.test(part) &&
          part.trim().length >= 2
        ) {
          return (
            <bdi key={i} dir="ltr" className="inline-block mx-0.5 font-bold">
              {part}
            </bdi>
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </>
  );
}
