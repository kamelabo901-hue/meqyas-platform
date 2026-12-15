"use client";

import { useEffect, useState } from "react";
import { Download, Share2, X } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
  studentName: string;
  subjectName: string;
  governorate: string;
  score: number;
  total: number;
  rank: number;
  totalParticipants: number;
  isGovRank: boolean;
}

export default function RankShareCardModal({
  open,
  onClose,
  studentName,
  subjectName,
  governorate,
  score,
  total,
  rank,
  totalParticipants,
  isGovRank,
}: Props) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const renderCard = () => {
      if (cancelled || typeof document === "undefined") return;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const W = 1080;
      const H = 1080;
      canvas.width = W;
      canvas.height = H;

    // Background Gradient
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, "#0f172a");
    grad.addColorStop(0.55, "#1e1b4b");
    grad.addColorStop(1, "#0f172a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Decorative Glow Circles
    ctx.fillStyle = "rgba(59, 130, 246, 0.16)";
    ctx.beginPath();
    ctx.arc(180, 180, 260, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
    ctx.beginPath();
    ctx.arc(900, 880, 280, 0, Math.PI * 2);
    ctx.fill();

    // Inner Card Frame
    ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
    ctx.lineWidth = 3;
    ctx.strokeRect(60, 60, W - 120, H - 120);

    ctx.textAlign = "center";
    ctx.direction = "rtl";

    // Brand Header
    ctx.fillStyle = "#fbbf24";
    ctx.font = "900 54px Cairo, Tahoma, sans-serif";
    ctx.fillText("منصة مِقياس | ٣ ثانوي", W / 2, 165);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 30px Cairo, Tahoma, sans-serif";
    ctx.fillText("منصة مش بتشرح.. بتقيس مستواك الحقيقي", W / 2, 220);

    // Student & Subject
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 44px Cairo, Tahoma, sans-serif";
    ctx.fillText(`${studentName} • تحدي ${subjectName}`, W / 2, 325);

    // Score Circle Box
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fillRect(180, 380, W - 360, 230);
    ctx.strokeStyle = "rgba(59, 130, 246, 0.5)";
    ctx.strokeRect(180, 380, W - 360, 230);

    // Force LTR for "score / total" so it never flips to "20 / 5" in RTL canvas
    ctx.direction = "ltr";
    ctx.fillStyle = "#60a5fa";
    ctx.font = "900 105px Cairo, Tahoma, sans-serif";
    ctx.fillText(`${score} / ${total}`, W / 2, 505);
    ctx.direction = "rtl";

    const pct = total > 0 ? Math.round((score / total) * 100) : 0;
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 32px Cairo, Tahoma, sans-serif";
    ctx.fillText(`نسبة الإتقان في الاختبار التشخيصي: ${pct}%`, W / 2, 575);

    // Rank Highlight Banner
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(120, 665, W - 240, 175);

    ctx.fillStyle = "#0f172a";
    ctx.font = "900 46px Cairo, Tahoma, sans-serif";
    ctx.fillText(
      isGovRank
        ? `المركز #${rank} على محافظة ${governorate}`
        : `المركز #${rank} على مستوى الجمهورية`,
      W / 2,
      745,
      W - 290
    );

    ctx.font = "800 30px Cairo, Tahoma, sans-serif";
    ctx.fillText(
      `وسط ${totalParticipants} طالب امتحنوا نفس الاختبار`,
      W / 2,
      805,
      W - 290
    );

    // Footer Challenge CTA
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 36px Cairo, Tahoma, sans-serif";
    ctx.fillText("تقدر تكسر رقمي في ١٥ دقيقة؟ ادخل تحدي مِقياس مجاناً!", W / 2, 935);

      setDataUrl(canvas.toDataURL("image/png"));
    };

    renderCard();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => renderCard()).catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [
    governorate,
    isGovRank,
    open,
    rank,
    score,
    studentName,
    subjectName,
    total,
    totalParticipants,
  ]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-black text-base sm:text-lg text-slate-900 flex items-center gap-2">
            <Share2 className="w-5 h-5 text-blue-600" />
            <span>كارت ترتيبك الجاهز للشير</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {dataUrl ? (
          <div className="rounded-2xl overflow-hidden border border-slate-200 mb-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={dataUrl}
              alt="شهادة ترتيب مِقياس"
              className="w-full h-auto block"
            />
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 mb-4 aspect-square bg-slate-900 flex items-center justify-center text-xs font-bold text-slate-300">
            جاري تجهيز كارت الترتيب...
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5">
          <a
            href={dataUrl}
            download={`meqyas-rank-${governorate}.png`}
            className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm flex items-center justify-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            <span>تحميل صورة الترتيب ونشرها في الجروب</span>
          </a>
        </div>
      </div>
    </div>
  );
}
