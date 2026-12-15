"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, MessageSquarePlus, Sparkles, Star } from "lucide-react";
import { EGYPT_GOVERNORATES } from "@/data/egyptGovernorates";
import { getCurrentStudent } from "@/lib/platformStore";
import { awardXp, playCelebrationSound } from "@/lib/gamification";

export interface PublicStudentReview {
  id: string;
  studentName: string;
  governorate: string;
  stream: string;
  rating: number;
  comment: string;
}

interface Props {
  reviews?: PublicStudentReview[];
  maxDisplay?: number;
  title?: string;
  className?: string;
}

export default function StudentReviewsSection({
  reviews: initialReviews,
  maxDisplay = 6,
  title = "آراء وتجارب طلاب ٣ ثانوي مع «مِقياس»",
  className = "",
}: Props) {
  const [reviews, setReviews] = useState<PublicStudentReview[]>(
    initialReviews || []
  );
  const [showForm, setShowForm] = useState(false);
  const [studentName, setStudentName] = useState("");
  const [governorate, setGovernorate] = useState("القاهرة");
  const [stream, setStream] = useState<"science_bio" | "science_math">(
    "science_bio"
  );
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialReviews) {
      setReviews(initialReviews);
    }
  }, [initialReviews]);

  useEffect(() => {
    const stu = getCurrentStudent();
    if (stu) {
      if (stu.name && stu.name !== "طالب مِقياس") setStudentName(stu.name);
      if (stu.governorate) setGovernorate(stu.governorate);
      if (stu.stream) setStream(stu.stream);
    }
    if (!initialReviews) {
      fetch("/api/public/sync", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.approvedReviews && Array.isArray(d.approvedReviews)) {
            setReviews(d.approvedReviews);
          }
        })
        .catch(() => {});
    }
  }, [initialReviews]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (studentName.trim().length < 2) {
      setError("اكتب اسمك (حرفين على الأقل).");
      return;
    }
    if (comment.trim().length < 10) {
      setError("اكتب رأيك بوضوح (١٠ حروف على الأقل عشان يفيد زمايلك).");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_review",
          review: {
            studentName: studentName.trim(),
            governorate,
            stream,
            rating,
            comment: comment.trim(),
          },
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "تعذر إرسال التقييم — حاول تاني.");
        return;
      }
      awardXp(50);
      playCelebrationSound();
      setSubmitted(true);
      setComment("");
    } catch {
      setError("مشكلة في الاتصال — حاول تاني.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      className={`rounded-3xl bg-white border-2 border-slate-200 p-5 sm:p-6 shadow-sm space-y-4 ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-1.5">
            <Star className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0" />
            <span>
              {title} {reviews.length > 0 ? `(${reviews.length})` : ""}
            </span>
          </h2>
          <p className="text-[11px] font-bold text-slate-500 mt-0.5">
            تقييمات حقيقية من طلاب دفعة ٢٠٢٧ — رأيك بيفرق مع زمايلك!
          </p>
        </div>

        {!submitted && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-black text-xs transition whitespace-nowrap"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>{showForm ? "إخفاء النموذج" : "اكتب رأيك (+50 XP)"}</span>
          </button>
        )}
      </div>

      {/* Real Approved Reviews Grid */}
      {reviews.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {reviews.slice(0, maxDisplay).map((rev) => (
            <div
              key={rev.id}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-black text-slate-900">
                    {rev.studentName}
                  </p>
                  <p className="text-[11px] font-bold text-slate-500">
                    {rev.stream} • {rev.governorate}
                  </p>
                </div>
                <span className="text-xs font-black text-amber-500 whitespace-nowrap">
                  {"★".repeat(rev.rating)}
                </span>
              </div>
              <p className="text-xs text-slate-700 font-semibold leading-relaxed">
                «{rev.comment}»
              </p>
            </div>
          ))}
        </div>
      ) : (
        !showForm &&
        !submitted && (
          <div className="rounded-2xl bg-gradient-to-l from-amber-50 to-slate-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                <span>كن من أوائل طلاب دفعة ٢٠٢٧ اللي يشاركوا تجربتهم!</span>
              </p>
              <p className="text-[11px] font-semibold text-slate-600">
                لا نضع أي تقييمات وهمية — اكتب رأيك الصادق بعد تجربة المنصة واكسب{" "}
                <strong>+50 XP</strong> فوراً.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-700 text-white font-black text-xs transition whitespace-nowrap shrink-0"
            >
              اكتب أول تقييم الآن ←
            </button>
          </div>
        )
      )}

      {/* Submission Confirmation */}
      {submitted && (
        <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-4 flex items-center gap-2.5 text-emerald-900">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <p className="text-xs sm:text-sm font-black">
            شكراً يا بطل! كسبت +50 XP 🎉 وتم استلام رأيك وهيتنشر على المنصة فور
            مراجعته في لوحة الإدارة.
          </p>
        </div>
      )}

      {/* Quick Review Submission Form */}
      {showForm && !submitted && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black text-slate-800">
              تقييمك للمنصة:
            </span>
            <div className="flex items-center gap-1" dir="ltr">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`${star} نجوم`}
                  className="p-0.5 transition hover:scale-110"
                >
                  <Star
                    className={`w-6 h-6 ${
                      star <= rating
                        ? "text-amber-400 fill-amber-400"
                        : "text-slate-300"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="اسمك (مثال: يوسف أحمد)"
              className="rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-xs font-bold focus:border-blue-600 focus:outline-none"
            />
            <select
              value={governorate}
              onChange={(e) => setGovernorate(e.target.value)}
              className="rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-xs font-bold focus:border-blue-600 focus:outline-none"
            >
              {EGYPT_GOVERNORATES.map((g) => (
                <option key={g.name} value={g.name}>
                  {g.name}
                </option>
              ))}
            </select>
            <select
              value={stream}
              onChange={(e) =>
                setStream(e.target.value as "science_bio" | "science_math")
              }
              className="rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-xs font-bold focus:border-blue-600 focus:outline-none"
            >
              <option value="science_bio">علمي علوم</option>
              <option value="science_math">علمي رياضة</option>
            </select>
          </div>

          <textarea
            rows={3}
            maxLength={320}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="احكيلنا بصراحة: إيه أكتر حاجة فادتك في الامتحان أو التشخيص؟"
            className="w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2.5 text-xs sm:text-sm font-semibold focus:border-blue-600 focus:outline-none"
          />

          {error && (
            <p className="text-xs font-bold text-rose-600">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-slate-900 hover:bg-blue-700 disabled:opacity-60 text-white font-black text-xs sm:text-sm transition"
          >
            {submitting
              ? "جاري إرسال تقييمك..."
              : "إرسال رأيي الحقيقي وكسب +50 XP ✨"}
          </button>
        </form>
      )}
    </section>
  );
}
