"use client";

import React from "react";

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;

/**
 * Renders option text safely in RTL Arabic exams:
 * - Pure Latin/math formulas & units (e.g. "Wb / (A·m)", "T · m² / A", "1 / 4")
 *   are rendered strictly left-to-right (<span dir="ltr">) so slashes, exponents,
 *   and parentheses never flip direction!
 * - Mixed Arabic + parenthesized math formulas keep Arabic RTL while isolating
 *   parenthesized Latin/fraction expressions in <bdi dir="ltr">.
 */
export default function MathOptionText({ text }: { text: string }) {
  if (!text) return null;

  if (!ARABIC_CHAR_RE.test(text)) {
    return (
      <span dir="ltr" className="inline-block text-left font-mono font-bold">
        {text}
      </span>
    );
  }

  // Isolate parenthesized pure-Latin/math segments inside Arabic text
  const parts = text.split(/(\([^()\u0600-\u06FF]+\))/g);
  if (parts.length === 1) {
    return <>{text}</>;
  }

  return (
    <>
      {parts.map((part, i) => {
        if (
          part.startsWith("(") &&
          part.endsWith(")") &&
          !ARABIC_CHAR_RE.test(part)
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
