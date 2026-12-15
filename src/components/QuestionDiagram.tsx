"use client";

import { QuestionDiagramType } from "@/types/platform";

interface Props {
  type?: QuestionDiagramType;
  imageUrl?: string;
  sourceLabel?: string;
}

function isSafeImageUrl(url?: string): url is string {
  return Boolean(url && /^(\/(?!\/)|https:\/\/)/.test(url));
}

export default function QuestionDiagram({ type, imageUrl, sourceLabel }: Props) {
  if (isSafeImageUrl(imageUrl)) {
    return (
      <figure className="my-4 rounded-2xl bg-white border border-slate-200 p-2 sm:p-3">
        <a
          href={imageUrl}
          target="_blank"
          rel="noreferrer"
          title="اضغط لتكبير الصورة"
          className="block"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt="صورة السؤال"
            loading="lazy"
            className="w-full h-auto rounded-xl"
          />
        </a>
        <figcaption className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500">
          <span>{sourceLabel || ""}</span>
          <span>اضغط على الصورة لتكبيرها</span>
        </figcaption>
      </figure>
    );
  }
  if (!type) return null;

  return (
    <div
      dir="ltr"
      className="my-4 p-3 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden"
    >
      {type === "parallel_resistors_3_6" && (
        <svg viewBox="0 0 360 150" className="w-full max-w-[340px] h-auto">
          {/* Incoming Current */}
          <line x1="20" y1="75" x2="90" y2="75" stroke="#0f172a" strokeWidth="3" />
          <polygon points="62,69 76,75 62,81" fill="#2563eb" />
          <text x="26" y="62" fill="#2563eb" fontSize="14" fontWeight="800">I = 9A</text>
          {/* Split */}
          <line x1="90" y1="35" x2="90" y2="115" stroke="#0f172a" strokeWidth="3" />
          <line x1="270" y1="35" x2="270" y2="115" stroke="#0f172a" strokeWidth="3" />
          {/* Top Branch 3 Ohm */}
          <line x1="90" y1="35" x2="140" y2="35" stroke="#0f172a" strokeWidth="3" />
          <polyline points="140,35 148,23 158,47 168,23 178,47 188,23 198,47 206,35" fill="none" stroke="#dc2626" strokeWidth="3" />
          <line x1="206" y1="35" x2="270" y2="35" stroke="#0f172a" strokeWidth="3" />
          <text x="155" y="18" fill="#dc2626" fontSize="14" fontWeight="800">R₁ = 3 Ω</text>
          <text x="100" y="27" fill="#2563eb" fontSize="12" fontWeight="700">I₁ = ?</text>
          {/* Bottom Branch 6 Ohm */}
          <line x1="90" y1="115" x2="140" y2="115" stroke="#0f172a" strokeWidth="3" />
          <polyline points="140,115 148,103 158,127 168,103 178,127 188,103 198,127 206,115" fill="none" stroke="#0f172a" strokeWidth="3" />
          <line x1="206" y1="115" x2="270" y2="115" stroke="#0f172a" strokeWidth="3" />
          <text x="155" y="144" fill="#0f172a" fontSize="14" fontWeight="800">R₂ = 6 Ω</text>
          {/* Outgoing */}
          <line x1="270" y1="75" x2="340" y2="75" stroke="#0f172a" strokeWidth="3" />
          <circle cx="90" cy="75" r="4.5" fill="#0f172a" />
          <circle cx="270" cy="75" r="4.5" fill="#0f172a" />
        </svg>
      )}

      {type === "three_parallel_12" && (
        <svg viewBox="0 0 360 175" className="w-full max-w-[340px] h-auto">
          <line x1="20" y1="88" x2="85" y2="88" stroke="#0f172a" strokeWidth="3" />
          <line x1="85" y1="28" x2="85" y2="148" stroke="#0f172a" strokeWidth="3" />
          <line x1="275" y1="28" x2="275" y2="148" stroke="#0f172a" strokeWidth="3" />
          <line x1="275" y1="88" x2="340" y2="88" stroke="#0f172a" strokeWidth="3" />
          {[28, 88, 148].map((y, idx) => (
            <g key={idx}>
              <line x1="85" y1={y} x2="140" y2={y} stroke="#0f172a" strokeWidth="3" />
              <polyline
                points={`140,${y} 148,${y - 10} 158,${y + 10} 168,${y - 10} 178,${y + 10} 188,${y - 10} 198,${y + 10} 206,${y}`}
                fill="none"
                stroke="#2563eb"
                strokeWidth="3"
              />
              <line x1="206" y1={y} x2="275" y2={y} stroke="#0f172a" strokeWidth="3" />
              <text x="215" y={y - 7} fill="#0f172a" fontSize="13" fontWeight="800">12 Ω</text>
            </g>
          ))}
          <text x="16" y="75" fill="#0f172a" fontSize="13" fontWeight="800">A</text>
          <text x="330" y="75" fill="#0f172a" fontSize="13" fontWeight="800">B</text>
        </svg>
      )}

      {type === "short_circuit_wire" && (
        <svg viewBox="0 0 360 140" className="w-full max-w-[340px] h-auto">
          <line x1="25" y1="70" x2="90" y2="70" stroke="#0f172a" strokeWidth="3" />
          <line x1="90" y1="35" x2="90" y2="105" stroke="#0f172a" strokeWidth="3" />
          <line x1="270" y1="35" x2="270" y2="105" stroke="#0f172a" strokeWidth="3" />
          <line x1="270" y1="70" x2="335" y2="70" stroke="#0f172a" strokeWidth="3" />
          {/* Resistor 10 Ohm */}
          <line x1="90" y1="35" x2="140" y2="35" stroke="#0f172a" strokeWidth="3" />
          <polyline points="140,35 148,23 158,47 168,23 178,47 188,23 198,47 206,35" fill="none" stroke="#0f172a" strokeWidth="3" />
          <line x1="206" y1="35" x2="270" y2="35" stroke="#0f172a" strokeWidth="3" />
          <text x="155" y="18" fill="#0f172a" fontSize="14" fontWeight="800">R = 10 Ω</text>
          {/* Short-circuit wire */}
          <line x1="90" y1="105" x2="270" y2="105" stroke="#dc2626" strokeWidth="3.5" strokeDasharray="6 3" />
          <text x="118" y="128" fill="#dc2626" fontSize="13" fontWeight="800">سلك مهمل المقاومة (R = 0)</text>
          <circle cx="90" cy="70" r="4" fill="#0f172a" />
          <circle cx="270" cy="70" r="4" fill="#0f172a" />
        </svg>
      )}

      {type === "closed_circuit_rheostat" && (
        <svg viewBox="0 0 360 175" className="w-full max-w-[340px] h-auto">
          {/* Main Loop */}
          <rect x="55" y="45" width="250" height="105" fill="none" stroke="#0f172a" strokeWidth="3" rx="6" />
          {/* Ammeter in series on left wire */}
          <circle cx="55" cy="98" r="16" fill="#ecfdf5" stroke="#059669" strokeWidth="2.5" />
          <text x="49" y="104" fill="#059669" fontSize="16" fontWeight="900">A</text>
          {/* Battery at top */}
          <rect x="158" y="34" width="44" height="22" fill="#f8fafc" />
          <line x1="170" y1="28" x2="170" y2="62" stroke="#0f172a" strokeWidth="3" />
          <line x1="186" y1="36" x2="186" y2="54" stroke="#0f172a" strokeWidth="5" />
          <text x="152" y="20" fill="#0f172a" fontSize="13" fontWeight="800">VB , r</text>
          {/* Voltmeter across battery */}
          <path d="M 125 45 L 125 14 L 150 14 M 210 14 L 235 14 L 235 45" fill="none" stroke="#2563eb" strokeWidth="2" />
          <circle cx="180" cy="86" r="16" fill="#eff6ff" stroke="#2563eb" strokeWidth="2.5" />
          <text x="174" y="92" fill="#2563eb" fontSize="16" fontWeight="900">V</text>
          <line x1="125" y1="45" x2="125" y2="86" stroke="#2563eb" strokeWidth="2" />
          <line x1="125" y1="86" x2="164" y2="86" stroke="#2563eb" strokeWidth="2" />
          <line x1="196" y1="86" x2="235" y2="86" stroke="#2563eb" strokeWidth="2" />
          <line x1="235" y1="86" x2="235" y2="45" stroke="#2563eb" strokeWidth="2" />
          {/* Rheostat at bottom */}
          <rect x="135" y="138" width="90" height="24" fill="#f8fafc" />
          <polyline points="135,150 145,138 157,162 169,138 181,162 193,138 205,162 217,150" fill="none" stroke="#dc2626" strokeWidth="3" />
          <line x1="150" y1="168" x2="205" y2="132" stroke="#dc2626" strokeWidth="2.5" />
          <polygon points="200,128 212,128 206,139" fill="#dc2626" />
          <text x="230" y="168" fill="#dc2626" fontSize="12" fontWeight="800">ريوستات S</text>
        </svg>
      )}

      {type === "kirchhoff_junction" && (
        <svg viewBox="0 0 340 155" className="w-full max-w-[320px] h-auto">
          {/* Center Node */}
          <circle cx="170" cy="78" r="7" fill="#0f172a" />
          {/* In 1: 4A */}
          <line x1="45" y1="30" x2="170" y2="78" stroke="#16a34a" strokeWidth="3" />
          <polygon points="118,52 106,56 111,44" fill="#16a34a" />
          <text x="45" y="25" fill="#16a34a" fontSize="14" fontWeight="800">4A (داخل)</text>
          {/* In 2: 3A */}
          <line x1="45" y1="126" x2="170" y2="78" stroke="#16a34a" strokeWidth="3" />
          <polygon points="118,104 111,112 106,100" fill="#16a34a" />
          <text x="45" y="145" fill="#16a34a" fontSize="14" fontWeight="800">3A (داخل)</text>
          {/* Out 1: 5A */}
          <line x1="170" y1="78" x2="295" y2="30" stroke="#dc2626" strokeWidth="3" />
          <polygon points="248,48 236,44 241,56" fill="#dc2626" />
          <text x="230" y="25" fill="#dc2626" fontSize="14" fontWeight="800">5A (خارج)</text>
          {/* Out 2: I4 = ? */}
          <line x1="170" y1="78" x2="295" y2="126" stroke="#2563eb" strokeWidth="3" strokeDasharray="6 4" />
          <text x="235" y="145" fill="#2563eb" fontSize="14" fontWeight="900">I₄ = ?</text>
        </svg>
      )}

      {type === "kirchhoff_branch_ab" && (
        <svg viewBox="0 0 360 115" className="w-full max-w-[340px] h-auto">
          <circle cx="30" cy="60" r="6" fill="#0f172a" />
          <text x="24" y="42" fill="#0f172a" fontSize="15" fontWeight="900">A</text>
          <line x1="36" y1="60" x2="100" y2="60" stroke="#0f172a" strokeWidth="3" />
          <polygon points="75,54 88,60 75,66" fill="#2563eb" />
          <text x="52" y="45" fill="#2563eb" fontSize="13" fontWeight="800">I = 2A</text>
          {/* Resistor 3 Ohm */}
          <polyline points="100,60 108,48 118,72 128,48 138,72 148,48 158,72 166,60" fill="none" stroke="#dc2626" strokeWidth="3" />
          <text x="115" y="95" fill="#dc2626" fontSize="14" fontWeight="800">3 Ω</text>
          <line x1="166" y1="60" x2="225" y2="60" stroke="#0f172a" strokeWidth="3" />
          {/* Battery 4V (+ on left, - on right) */}
          <line x1="225" y1="38" x2="225" y2="82" stroke="#0f172a" strokeWidth="3" />
          <line x1="240" y1="48" x2="240" y2="72" stroke="#0f172a" strokeWidth="5" />
          <text x="212" y="34" fill="#16a34a" fontSize="14" fontWeight="900">+</text>
          <text x="244" y="34" fill="#dc2626" fontSize="14" fontWeight="900">-</text>
          <text x="218" y="98" fill="#0f172a" fontSize="14" fontWeight="800">4 V</text>
          <line x1="240" y1="60" x2="324" y2="60" stroke="#0f172a" strokeWidth="3" />
          <circle cx="330" cy="60" r="6" fill="#0f172a" />
          <text x="324" y="42" fill="#0f172a" fontSize="15" fontWeight="900">B</text>
        </svg>
      )}

      {type === "two_wires_neutral" && (
        <svg viewBox="0 0 340 155" className="w-full max-w-[320px] h-auto">
          {/* Wire 1 */}
          <line x1="85" y1="20" x2="85" y2="135" stroke="#2563eb" strokeWidth="4" />
          <polygon points="79,48 85,32 91,48" fill="#2563eb" />
          <text x="55" y="80" fill="#2563eb" fontSize="15" fontWeight="900">I</text>
          {/* Wire 2 */}
          <line x1="255" y1="20" x2="255" y2="135" stroke="#dc2626" strokeWidth="4" />
          <polygon points="249,48 255,32 261,48" fill="#dc2626" />
          <text x="268" y="80" fill="#dc2626" fontSize="15" fontWeight="900">2I</text>
          {/* Distance 30cm */}
          <line x1="90" y1="115" x2="250" y2="115" stroke="#475569" strokeWidth="2" strokeDasharray="5 4" />
          <text x="144" y="138" fill="#0f172a" fontSize="14" fontWeight="800">d = 30 cm</text>
          {/* Neutral Point hint */}
          <circle cx="142" cy="78" r="5" fill="#16a34a" />
          <text x="128" y="65" fill="#16a34a" fontSize="12" fontWeight="800">نقطة التعادل</text>
        </svg>
      )}

      {type === "rlc_series_circuit" && (
        <svg viewBox="0 0 360 150" className="w-full max-w-[340px] h-auto">
          <rect x="40" y="35" width="280" height="90" fill="none" stroke="#0f172a" strokeWidth="3" rx="6" />
          {/* R */}
          <rect x="68" y="25" width="54" height="20" fill="#f8fafc" />
          <polyline points="68,35 74,26 82,44 90,26 98,44 106,26 114,44 122,35" fill="none" stroke="#0f172a" strokeWidth="2.8" />
          <text x="72" y="18" fill="#0f172a" fontSize="12" fontWeight="800">R = 6Ω</text>
          {/* L */}
          <rect x="150" y="23" width="60" height="22" fill="#f8fafc" />
          <path d="M150,35 Q157,18 165,35 Q172,18 180,35 Q187,18 195,35 Q202,18 210,35" fill="none" stroke="#2563eb" strokeWidth="2.8" />
          <text x="152" y="16" fill="#2563eb" fontSize="12" fontWeight="800">XL = 12Ω</text>
          {/* C */}
          <rect x="248" y="22" width="22" height="26" fill="#f8fafc" />
          <line x1="254" y1="22" x2="254" y2="48" stroke="#dc2626" strokeWidth="3" />
          <line x1="264" y1="22" x2="264" y2="48" stroke="#dc2626" strokeWidth="3" />
          <text x="234" y="16" fill="#dc2626" fontSize="12" fontWeight="800">XC = 4Ω</text>
          {/* AC Source */}
          <circle cx="180" cy="125" r="16" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
          <path d="M170,125 Q175,116 180,125 T190,125" fill="none" stroke="#0f172a" strokeWidth="2.5" />
        </svg>
      )}

      {type === "catalyst_energy_graph" && (
        <svg viewBox="0 0 360 165" className="w-full max-w-[340px] h-auto">
          <line x1="40" y1="140" x2="330" y2="140" stroke="#0f172a" strokeWidth="2.5" />
          <line x1="40" y1="20" x2="40" y2="140" stroke="#0f172a" strokeWidth="2.5" />
          {/* Without catalyst */}
          <path d="M50,80 L105,80 Q175,5 235,115 L310,115" fill="none" stroke="#dc2626" strokeWidth="3" />
          {/* With catalyst */}
          <path d="M105,80 Q175,45 235,115" fill="none" stroke="#16a34a" strokeWidth="3" strokeDasharray="6 4" />
          {/* Delta H arrow */}
          <line x1="265" y1="80" x2="265" y2="115" stroke="#2563eb" strokeWidth="2.5" />
          <text x="272" y="102" fill="#2563eb" fontSize="13" fontWeight="900">ΔH ثابتة</text>
          <text x="148" y="22" fill="#dc2626" fontSize="12" fontWeight="800">بدون حفاز</text>
          <text x="150" y="68" fill="#16a34a" fontSize="12" fontWeight="800">بوجود حفاز</text>
        </svg>
      )}

      {type === "wire_stretch_compare" && (
        <svg viewBox="0 0 360 125" className="w-full max-w-[340px] h-auto">
          {/* Original Wire */}
          <rect x="30" y="22" width="120" height="22" rx="11" fill="#93c5fd" stroke="#2563eb" strokeWidth="2.5" />
          <text x="72" y="37" fill="#1e3a8a" fontSize="12" fontWeight="900" direction="ltr">L , A</text>
          <text x="165" y="38" fill="#0f172a" fontSize="13" fontWeight="800">قبل السحب</text>
          {/* Stretched Wire */}
          <rect x="30" y="72" width="240" height="12" rx="6" fill="#fca5a5" stroke="#dc2626" strokeWidth="2.5" />
          <text x="122" y="106" fill="#dc2626" fontSize="13" fontWeight="900" direction="ltr">L₂ = 2L</text>
          <text x="188" y="106" fill="#0f172a" fontSize="12" fontWeight="800">بعد السحب (الحجم ثابت)</text>
        </svg>
      )}

      {type === "vi_graph_wires" && (
        <svg viewBox="0 0 340 185" className="w-full max-w-[330px] h-auto">
          <line x1="45" y1="155" x2="310" y2="155" stroke="#0f172a" strokeWidth="2.5" />
          <line x1="45" y1="20" x2="45" y2="155" stroke="#0f172a" strokeWidth="2.5" />
          <text x="18" y="28" fill="#0f172a" fontSize="13" fontWeight="900">V (V)</text>
          <text x="295" y="175" fill="#0f172a" fontSize="13" fontWeight="900">I (A)</text>
          {/* Wire X at 60 deg */}
          <line x1="45" y1="155" x2="125" y2="25" stroke="#dc2626" strokeWidth="3" />
          <text x="130" y="34" fill="#dc2626" fontSize="13" fontWeight="900">سلك X (60°)</text>
          {/* Wire Y at 30 deg */}
          <line x1="45" y1="155" x2="275" y2="75" stroke="#2563eb" strokeWidth="3" />
          <text x="225" y="68" fill="#2563eb" fontSize="13" fontWeight="900">سلك Y (30°)</text>
          <path d="M95,155 A50,50 0 0,0 88,139" fill="none" stroke="#2563eb" strokeWidth="2" />
          <text x="102" y="148" fill="#2563eb" fontSize="11" fontWeight="800">30°</text>
          <path d="M75,155 A30,30 0 0,0 60,129" fill="none" stroke="#dc2626" strokeWidth="2" />
          <text x="64" y="124" fill="#dc2626" fontSize="11" fontWeight="800">60°</text>
        </svg>
      )}

      {type === "battery_vi_graph" && (
        <svg viewBox="0 0 340 185" className="w-full max-w-[330px] h-auto">
          <line x1="50" y1="150" x2="310" y2="150" stroke="#0f172a" strokeWidth="2.5" />
          <line x1="50" y1="20" x2="50" y2="150" stroke="#0f172a" strokeWidth="2.5" />
          <text x="14" y="28" fill="#0f172a" fontSize="13" fontWeight="900">V (V)</text>
          <text x="292" y="172" fill="#0f172a" fontSize="13" fontWeight="900">I (A)</text>
          {/* Downward line from (0,12V) to (6A,0) */}
          <line x1="50" y1="35" x2="260" y2="150" stroke="#2563eb" strokeWidth="3.5" />
          <circle cx="50" cy="35" r="4.5" fill="#dc2626" />
          <circle cx="260" cy="150" r="4.5" fill="#dc2626" />
          <text x="16" y="40" fill="#dc2626" fontSize="13" fontWeight="900">12</text>
          <text x="255" y="170" fill="#dc2626" fontSize="13" fontWeight="900">6</text>
          <text x="135" y="65" fill="#2563eb" fontSize="12" fontWeight="800">V = VB - I·r</text>
        </svg>
      )}

      {type === "faraday_flux_graph" && (
        <svg viewBox="0 0 350 185" className="w-full max-w-[340px] h-auto">
          <line x1="45" y1="150" x2="325" y2="150" stroke="#0f172a" strokeWidth="2.5" />
          <line x1="45" y1="20" x2="45" y2="150" stroke="#0f172a" strokeWidth="2.5" />
          <text x="10" y="28" fill="#0f172a" fontSize="12" fontWeight="900">Φ (Wb)</text>
          <text x="305" y="170" fill="#0f172a" fontSize="12" fontWeight="900">t (s)</text>
          {/* Trapezoid: (0,0)->(2,0.4)->(4,0.4)->(5,0) */}
          <polyline points="45,150 145,45 245,45 295,150" fill="none" stroke="#16a34a" strokeWidth="3.5" />
          <line x1="145" y1="45" x2="145" y2="150" stroke="#94a3b8" strokeDasharray="4 4" />
          <line x1="245" y1="45" x2="245" y2="150" stroke="#94a3b8" strokeDasharray="4 4" />
          <text x="140" y="168" fill="#0f172a" fontSize="12" fontWeight="800">2</text>
          <text x="240" y="168" fill="#0f172a" fontSize="12" fontWeight="800">4</text>
          <text x="290" y="168" fill="#0f172a" fontSize="12" fontWeight="800">5</text>
          <text x="14" y="50" fill="#16a34a" fontSize="12" fontWeight="900">0.4</text>
          <text x="82" y="88" fill="#2563eb" fontSize="11" fontWeight="800">AB</text>
          <text x="188" y="38" fill="#dc2626" fontSize="11" fontWeight="800">BC</text>
          <text x="274" y="92" fill="#7c3aed" fontSize="11" fontWeight="800">CD</text>
        </svg>
      )}

      {type === "photoelectric_ke_graph" && (
        <svg viewBox="0 0 340 190" className="w-full max-w-[330px] h-auto">
          <line x1="55" y1="120" x2="315" y2="120" stroke="#0f172a" strokeWidth="2.5" />
          <line x1="55" y1="18" x2="55" y2="180" stroke="#0f172a" strokeWidth="2.5" />
          <text x="10" y="28" fill="#0f172a" fontSize="12" fontWeight="900">KE</text>
          <text x="298" y="138" fill="#0f172a" fontSize="12" fontWeight="900">ν (Hz)</text>
          {/* Dashed extension below axis */}
          <line x1="55" y1="168" x2="145" y2="120" stroke="#94a3b8" strokeWidth="2.5" strokeDasharray="5 4" />
          {/* Solid line above threshold */}
          <line x1="145" y1="120" x2="285" y2="45" stroke="#dc2626" strokeWidth="3.5" />
          <circle cx="145" cy="120" r="4.5" fill="#2563eb" />
          <circle cx="55" cy="168" r="4.5" fill="#dc2626" />
          <text x="138" y="140" fill="#2563eb" fontSize="12" fontWeight="900">νc</text>
          <text x="15" y="172" fill="#dc2626" fontSize="12" fontWeight="900">-Ew</text>
          <text x="200" y="55" fill="#dc2626" fontSize="11" fontWeight="800">الميل = ثابت بلانك h</text>
        </svg>
      )}

      {type === "chem_equilibrium_graph" && (
        <svg viewBox="0 0 350 185" className="w-full max-w-[340px] h-auto">
          <line x1="45" y1="155" x2="325" y2="155" stroke="#0f172a" strokeWidth="2.5" />
          <line x1="45" y1="20" x2="45" y2="155" stroke="#0f172a" strokeWidth="2.5" />
          <text x="8" y="28" fill="#0f172a" fontSize="11" fontWeight="900">التركيز</text>
          <text x="295" y="173" fill="#0f172a" fontSize="11" fontWeight="900">الزمن t</text>
          {/* Vertical dashed line at t1 */}
          <line x1="165" y1="25" x2="165" y2="155" stroke="#dc2626" strokeDasharray="4 4" strokeWidth="2" />
          <text x="158" y="172" fill="#dc2626" fontSize="12" fontWeight="900">t₁</text>
          {/* Spike in N2 then gradual drop */}
          <path d="M55,80 L165,80 L165,35 Q220,58 310,60" fill="none" stroke="#2563eb" strokeWidth="3" />
          <text x="275" y="52" fill="#2563eb" fontSize="11" fontWeight="900">N₂</text>
          {/* Gradual rise in NH3 */}
          <path d="M55,125 L165,125 Q220,102 310,98" fill="none" stroke="#16a34a" strokeWidth="3" />
          <text x="272" y="92" fill="#16a34a" fontSize="11" fontWeight="900">NH₃</text>
        </svg>
      )}

      {type === "chem_titration_ph_curve" && (
        <svg viewBox="0 0 340 185" className="w-full max-w-[330px] h-auto">
          <line x1="45" y1="155" x2="315" y2="155" stroke="#0f172a" strokeWidth="2.5" />
          <line x1="45" y1="20" x2="45" y2="155" stroke="#0f172a" strokeWidth="2.5" />
          <text x="14" y="28" fill="#0f172a" fontSize="12" fontWeight="900">pH</text>
          <text x="255" y="174" fill="#0f172a" fontSize="11" fontWeight="900">حجم NaOH</text>
          {/* pH = 7 reference */}
          <line x1="45" y1="90" x2="305" y2="90" stroke="#94a3b8" strokeDasharray="4 4" />
          <text x="25" y="94" fill="#64748b" fontSize="11" fontWeight="800">7</text>
          {/* S-curve with equivalence point at pH ~ 8.8 */}
          <path d="M55,130 C115,125 160,118 175,72 C185,40 225,35 300,32" fill="none" stroke="#7c3aed" strokeWidth="3.5" />
          <circle cx="175" cy="72" r="4.5" fill="#dc2626" />
          <text x="184" y="75" fill="#dc2626" fontSize="11" fontWeight="900">نقطة التكافؤ (pH ≈ 8.8)</text>
        </svg>
      )}
    </div>
  );
}
