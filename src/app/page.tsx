"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  Crown,
  Layers,
  Lock,
  Sparkles,
  Target,
} from "lucide-react";
import { EGYPT_GOVERNORATES } from "@/data/egyptGovernorates";
import { SUBJECTS_META } from "@/data/subjectsMeta";
import {
  captureIncomingReferralCode,
  getAllLessons,
  getCurrentStudent,
  getFreeChosenChapter,
  getMyAttempts,
  getStudentRewardEntitlements,
  getSubjectChapters,
} from "@/lib/platformStore";
import { ExamAttempt, StreamType, SubjectId } from "@/types/platform";
import DailyTrapCard from "@/components/DailyTrapCard";
import PhoneRecoveryWidget from "@/components/PhoneRecoveryWidget";
import ContestCountdownBanner from "@/components/ContestCountdownBanner";

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [governorate, setGovernorate] = useState<string>("القاهرة");
  const [stream, setStream] = useState<StreamType>("science_bio");
  const [subject, setSubject] = useState<SubjectId>("physics");
  const [examMode, setExamMode] = useState<"full" | "chapter">("full");
  const [selectedChapter, setSelectedChapter] = useState<string>("");
  const [isPremium, setIsPremium] = useState(false);
  const [latestAttempt, setLatestAttempt] = useState<ExamAttempt | null>(null);
  const [unlockedWeakLessonsCount, setUnlockedWeakLessonsCount] = useState(1);
  const [showNewDiagnostic, setShowNewDiagnostic] = useState(false);
  const [invited, setInvited] = useState(false);
  const [approvedReviews, setApprovedReviews] = useState<
    Array<{
      id: string;
      studentName: string;
      governorate: string;
      stream: string;
      rating: number;
      comment: string;
    }>
  >([]);

  useEffect(() => {
    const saved = getCurrentStudent();
    setIsPremium(Boolean(saved?.isPremium));
    setUnlockedWeakLessonsCount(
      getStudentRewardEntitlements(saved).unlockedWeakLessonsCount
    );
    if (saved) {
      setGovernorate(saved.governorate);
      setStream(saved.stream);
    }

    const attempts = getMyAttempts().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const mostRecentAttempt = attempts[0] ?? null;
    setLatestAttempt(mostRecentAttempt);
    if (mostRecentAttempt) {
      if (
        SUBJECTS_META.some(
          (item) => item.id === mostRecentAttempt.subjectId && item.available
        )
      ) {
        setSubject(mostRecentAttempt.subjectId);
      }
      setGovernorate((current) => saved?.governorate || mostRecentAttempt.governorate || current);
      setStream(saved?.stream || mostRecentAttempt.stream);
    }

    const qGov = searchParams.get("gov");
    const qSub = searchParams.get("subject") as SubjectId | null;
    const qStream = searchParams.get("stream") as StreamType | null;
    const qRef = searchParams.get("ref");

    if (qRef && qRef.toUpperCase().startsWith("MQ-")) {
      captureIncomingReferralCode(qRef);
      setInvited(true);
    } else setInvited(false);
    if (qGov && EGYPT_GOVERNORATES.some((g) => g.name === qGov)) {
      setGovernorate(qGov);
    }
    if (qStream === "science_bio" || qStream === "science_math") {
      setStream(qStream);
    }
    if (
      qSub &&
      ["physics", "chemistry", "arabic", "english", "biology", "math"].includes(qSub)
    ) {
      setSubject(qSub);
    }

    fetch("/api/public/sync", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.approvedReviews && Array.isArray(d.approvedReviews)) {
          setApprovedReviews(d.approvedReviews);
        }
      })
      .catch(() => {});
    setShowNewDiagnostic(Boolean(qSub || qRef || qGov || qStream));
  }, [searchParams]);

  const subjects = SUBJECTS_META.filter((s) => s.streams.includes(stream));
  const subjectChapters = getSubjectChapters(subject);
  const freeChosenForSubject = getFreeChosenChapter(subject);
  const activeChapter =
    subjectChapters.find((c) => c.chapterTitle === selectedChapter)
      ?.chapterTitle ||
    freeChosenForSubject ||
    subjectChapters[0]?.chapterTitle ||
    "";
  const activeChapterIdx = subjectChapters.findIndex(
    (c) => c.chapterTitle === activeChapter
  );
  const isChapterLocked = (chapterTitle: string) => {
    if (isPremium) return false;
    if (!freeChosenForSubject) return false; // Any 1 chapter of student's choice is free!
    return freeChosenForSubject !== chapterTitle;
  };
  const isSelectedChapterLocked =
    examMode === "chapter" && isChapterLocked(activeChapter);
  const latestLessonBreakdown = latestAttempt?.lessonBreakdown ?? [];
  const availableWeakLessonIds = latestAttempt?.weakestThreeLessonIds.slice(
    0,
    unlockedWeakLessonsCount
  ) ?? [];
  const unfinishedLessonId = availableWeakLessonIds.find(
    (id) => !latestLessonBreakdown.find((lesson) => lesson.lessonId === id)?.remedialCompleted
  );
  const lockedNextLessonId = latestAttempt?.weakestThreeLessonIds
    .slice(unlockedWeakLessonsCount)
    .find((id) => !latestLessonBreakdown.find((lesson) => lesson.lessonId === id)?.remedialCompleted);
  const nextLesson = latestAttempt && unfinishedLessonId
    ? getAllLessons(latestAttempt.subjectId).find((lesson) => lesson.id === unfinishedLessonId)
    : undefined;
  const journeyStage = !latestAttempt || showNewDiagnostic
    ? 0
    : nextLesson || lockedNextLessonId
    ? 1
    : 2;
  const journeySteps = [
    "قِس مستواك",
    "عالج الدرس الأهم",
    "اختبر تقدمك",
  ];

  const start = () => {
    if (isSelectedChapterLocked) {
      router.push("/subscribe?reason=chapter");
      return;
    }
    const params = new URLSearchParams({
      gov: governorate,
      stream,
      scope: examMode === "chapter" ? "chapter" : "full",
    });
    if (examMode === "chapter" && activeChapter) {
      params.set("chapter", activeChapter);
    }
    router.push(`/exam/${subject}?${params.toString()}`);
  };

  const latestSubjectName = SUBJECTS_META.find(
    (item) => item.id === latestAttempt?.subjectId
  )?.name;

  return (
    <div className="pb-12">
      {/* Brand Hero matching Facebook Page Visual Identity */}
      <div className="meqyas-blueprint text-white pt-5 pb-6 px-4 mb-5 border-b-4 border-blue-500/40">
        <div className="mx-auto max-w-xl flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand-mascot.jpg"
            alt="شخصية منصة مِقياس"
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-blue-400/60 shadow-xl shrink-0"
          />
          <div>
            <span className="inline-block text-[11px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-2.5 py-0.5 rounded-full mb-1.5">
              مِقياس ٣ ثانوي علمي • مش بتشرح، بتقيس
            </span>
            <h1 className="text-xl sm:text-2xl font-black leading-snug text-white">
              تايه ومش عارف تبدأ منين؟
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5 leading-relaxed">
              ٢٠ سؤال في ١٥ دقيقة نكشف بيهم أضعف ٣ دروس ونسوقك فيهم خطوة بخطوة.
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-xl px-4 sm:px-6">
      {invited && (
        <div className="mb-5 rounded-xl border border-[#d6edc5] bg-[#f3ffe4] px-4 py-3 text-sm font-bold text-[#335f21]">
          صاحبك دعاك للتحدي. ابدأ الاختبار وشوف نتيجتك.
        </div>
      )}

      <section className="path-card mb-5 bg-[#fffdf5] p-5 sm:p-6" aria-labelledby="journey-heading">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#e8f8dc] text-[#368b0b]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-[#368b0b]">مسار مذاكرتك</p>
              <h2 id="journey-heading" className="mt-0.5 text-lg font-black text-slate-900">
                خطوة واحدة كل مرة
              </h2>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-slate-600 shadow-sm">
            {(["١", "٢", "٣"] as const)[journeyStage]} / ٣
          </span>
        </div>

        <ol className="learning-path mt-4" aria-label="مراحل خطة المذاكرة">
          {journeySteps.map((label, index) => {
            const state = index < journeyStage
              ? "complete"
              : index === journeyStage
              ? "active"
              : "locked";
            return (
              <li
                key={label}
                className="learning-path-step"
                data-state={state}
                aria-current={state === "active" ? "step" : undefined}
              >
                <span className="learning-path-node">
                  {state === "complete" ? (
                    <Check className="h-4 w-4" />
                  ) : state === "active" ? (
                    <Target className="h-4 w-4" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                </span>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-extrabold">{label}</span>
                  <span className={`text-[11px] font-bold ${state === "active" ? "text-[#368b0b]" : "text-slate-400"}`}>
                    {state === "active" ? "أنت هنا" : state === "complete" ? "تمت" : "بعدها"}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {latestAttempt && !showNewDiagnostic ? (
        <section className="path-card p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#e8f8dc] text-[#368b0b]">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-[#368b0b]">خطوتك الجاية</p>
              <p className="mt-0.5 text-sm text-slate-500">بناءً على آخر قياس لك</p>
            </div>
          </div>

          {nextLesson ? (
            <>
              <p className="mb-1 text-sm font-bold text-slate-500">{latestSubjectName}</p>
              <h1 className="text-2xl font-black leading-snug text-slate-950 sm:text-3xl">
                ابدأ بدرس {nextLesson.title}
              </h1>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                ده أول درس محتاج تركز عليه. هنمشي معاك في الشرح والتدريب خطوة بخطوة.
              </p>
              <Link
                href={`/remedial/${nextLesson.id}?attemptId=${latestAttempt.id}`}
                className="path-cta mt-6 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-4 text-base font-black"
              >
                ابدأ علاج الدرس
                <ArrowLeft className="h-5 w-5" />
              </Link>
            </>
          ) : lockedNextLessonId ? (
            <>
              <p className="mb-1 text-sm font-bold text-slate-500">{latestSubjectName}</p>
              <h1 className="text-2xl font-black leading-snug text-slate-950 sm:text-3xl">
                خلصت الدروس المفتوحة في خطتك
              </h1>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                افتح نتيجتك علشان تشوف خيارات الوصول للدرس التالي.
              </p>
              <Link
                href={`/results/${latestAttempt.id}`}
                className="path-cta mt-6 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-4 text-base font-black"
              >
                افتح خطوتك التالية
                <ArrowLeft className="h-5 w-5" />
              </Link>
            </>
          ) : (
            <>
              <p className="mb-1 text-sm font-bold text-slate-500">{latestSubjectName}</p>
              <h1 className="text-2xl font-black leading-snug text-slate-950 sm:text-3xl">
                خلصت خطوات خطتك الحالية
              </h1>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                اعمل قياس جديد وشوف إيه اللي اتحسن وإيه خطوتك التالية.
              </p>
              <Link
                href={`/exam/${latestAttempt.subjectId}?${new URLSearchParams({
                  gov: latestAttempt.governorate,
                  stream: latestAttempt.stream,
                  scope: "full",
                }).toString()}`}
                className="path-cta mt-6 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-4 text-base font-black"
              >
                قِس تقدمك الآن
                <ArrowLeft className="h-5 w-5" />
              </Link>
            </>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <Link
              href={`/results/${latestAttempt.id}`}
              className="inline-flex items-center gap-1 text-sm font-bold text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-slate-900"
            >
              راجع نتيجتك
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => setShowNewDiagnostic(true)}
              className="text-sm font-bold text-slate-500 hover:text-[#368b0b]"
            >
              اختبر مادة تانية
            </button>
          </div>
        </section>
      ) : (
        <>
          <div className="mb-5">
            <p className="mb-2 text-sm font-extrabold text-[#368b0b]">ابدأ من هنا</p>
            <h1 className="text-2xl font-black leading-tight text-slate-950 sm:text-3xl">
              اختار أول مادة
            </h1>
            <p className="mt-3 max-w-lg text-sm leading-7 text-slate-600 sm:text-base">
              هنقيس مستواك فيها، وبعدها نفتحلك الخطوة المناسبة.
            </p>
          </div>

          <section aria-labelledby="subject-heading" className="path-card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#58cc02] text-sm font-black text-white">١</span>
              <h2 id="subject-heading" className="text-base font-black text-slate-900">
                اختار مادة واحدة
              </h2>
            </div>

            <div className="space-y-2">
              {subjects.map((item) => {
                const active = subject === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!item.available}
                    aria-pressed={active}
                    onClick={() => item.available && setSubject(item.id)}
                    className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-right transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                      !item.available
                        ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400"
                        : active
                        ? "border-[#58cc02] bg-[#f3ffe4] text-slate-950 shadow-[0_3px_0_#d8edc8]"
                        : "border-slate-200 bg-white text-slate-800 hover:border-slate-400"
                    }`}
                  >
                    <span className="font-extrabold">{item.name}</span>
                    {!item.available ? (
                      <span className="flex items-center gap-1 text-[11px] font-bold bg-slate-100 text-slate-500 px-2.5 py-0.5 rounded-full">
                        <Lock className="h-3 w-3" />
                        {item.chapterBadge}
                      </span>
                    ) : active ? (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#58cc02] text-white" aria-label="محدد">
                        <Check className="h-4 w-4" />
                      </span>
                    ) : (
                      <span className="h-5 w-5 rounded-full border border-slate-300" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Exam Depth Selector: Full Subject (Free) vs Single Chapter Deep-Dive (VIP) */}
            <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setExamMode("full")}
                  className={`py-2.5 px-3 rounded-xl border-2 text-xs font-black transition ${
                    examMode === "full"
                      ? "border-[#58cc02] bg-[#f3ffe4] text-slate-900"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  قياس شامل (٢٠ سؤال • مجاني)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExamMode("chapter");
                    if (!selectedChapter && subjectChapters[0]) {
                      setSelectedChapter(subjectChapters[0].chapterTitle);
                    }
                  }}
                  className={`py-2.5 px-3 rounded-xl border-2 text-xs font-black flex items-center justify-center gap-1 transition ${
                    examMode === "chapter"
                      ? "border-amber-500 bg-amber-50 text-amber-950"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 text-amber-600" />
                  <span>باب واحد متخصص</span>
                  {!isPremium && <Crown className="w-3.5 h-3.5 text-amber-500" />}
                </button>
              </div>

              {examMode === "chapter" && subjectChapters.length > 0 && (
                <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
                  <p className="text-[11px] font-black text-amber-950">
                    {isPremium
                      ? "اختار أي باب عايز تمتحن فيه بعمق (كل الأبواب مفتوحة VIP):"
                      : freeChosenForSubject
                      ? "اختار الباب اللي عايز تمتحن فيه (بابك المجاني مفتوح، وباقي الأبواب VIP):"
                      : "اختار أي باب ذاكرته لتجربته مجاناً (باب واحد من اختيارك لكل مادة — باقي الأبواب VIP):"}
                  </p>
                  <div className="space-y-1.5">
                    {subjectChapters.map((ch) => {
                      const locked = isChapterLocked(ch.chapterTitle);
                      const picked = activeChapter === ch.chapterTitle;
                      return (
                        <button
                          key={ch.chapterTitle}
                          type="button"
                          onClick={() => setSelectedChapter(ch.chapterTitle)}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-right text-xs font-bold transition ${
                            picked
                              ? "border-amber-500 bg-white text-slate-950 shadow-sm"
                              : "border-amber-100 bg-white/60 text-slate-700 hover:bg-white"
                          }`}
                        >
                          <span className="truncate">{ch.chapterTitle}</span>
                          <span className="shrink-0 text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 inline-flex items-center gap-1">
                            {locked ? (
                              <>
                                <Lock className="w-2.5 h-2.5 text-amber-600" />
                                VIP •{" "}
                                {ch.questionCount > 20
                                  ? `٢٠ من بنك ${ch.questionCount}`
                                  : ch.questionCount >= 3 && ch.questionCount <= 10
                                  ? `${ch.questionCount} أسئلة`
                                  : `${ch.questionCount} سؤال`}
                              </>
                            ) : ch.questionCount > 20 ? (
                              `٢٠ سؤال من بنك ${ch.questionCount}`
                            ) : ch.questionCount >= 3 && ch.questionCount <= 10 ? (
                              `${ch.questionCount} أسئلة`
                            ) : (
                              `${ch.questionCount} سؤال`
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="mb-5 mt-5 border-t border-slate-100 pt-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-sm font-black text-slate-700">٢</span>
                <h2 className="text-sm font-extrabold text-slate-800">بيانات ترتيبك</h2>
              </div>
              <div className="grid grid-cols-5 gap-2">
                <label className="col-span-3">
                  <span className="sr-only">المحافظة</span>
                  <select
                    value={governorate}
                    onChange={(event) => setGovernorate(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-bold text-slate-800 focus:border-[#58cc02] focus:outline-none focus:ring-2 focus:ring-[#e8f8dc]"
                  >
                    {EGYPT_GOVERNORATES.map((item) => (
                      <option key={item.name} value={item.name}>محافظة {item.name}</option>
                    ))}
                  </select>
                </label>
                <label className="col-span-2">
                  <span className="sr-only">الشعبة</span>
                  <select
                    value={stream}
                    onChange={(event) => {
                      const nextStream = event.target.value as StreamType;
                      setStream(nextStream);
                      const validInNext = SUBJECTS_META.find(
                        (s) => s.id === subject && s.streams.includes(nextStream)
                      );
                      if (!validInNext) {
                        setSubject(
                          nextStream === "science_math" ? "math" : "biology"
                        );
                        setSelectedChapter("");
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-bold text-slate-800 focus:border-[#58cc02] focus:outline-none focus:ring-2 focus:ring-[#e8f8dc]"
                  >
                    <option value="science_bio">علوم</option>
                    <option value="science_math">رياضة</option>
                  </select>
                </label>
              </div>
            </div>

            <button
              type="button"
              onClick={start}
              className="path-cta flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-4 text-base font-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#46a302]"
            >
              {isSelectedChapterLocked ? (
                <>
                  <Crown className="h-5 w-5" />
                  <span>اشترك VIP (٤٩ ج/شهر) وافتح كل الأبواب</span>
                </>
              ) : (
                <>
                  <span>
                    {examMode === "chapter"
                      ? "ابدأ امتحان الباب المتخصص"
                      : "ابدأ القياس الشامل"}
                  </span>
                  <ArrowLeft className="h-5 w-5" />
                </>
              )}
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500">
              <Clock3 className="h-3.5 w-3.5" />
              {examMode === "chapter" && subjectChapters[activeChapterIdx]
                ? (() => {
                    const cnt = subjectChapters[activeChapterIdx].questionCount;
                    return cnt > 20
                      ? `٢٠ سؤال عشوائي من بنك ${cnt} سؤال · ١٥ دقيقة`
                      : `${cnt} سؤال متخصص على الباب · ١٥ دقيقة`;
                  })()
                : "٢٠ سؤال · ١٥ دقيقة · مجاني"}
            </p>
          </section>

          {latestAttempt && (
            <button
              type="button"
              onClick={() => setShowNewDiagnostic(false)}
              className="mt-4 w-full text-center text-sm font-bold text-slate-500 hover:text-[#368b0b]"
            >
              ارجع لخطوتك السابقة
            </button>
          )}
        </>
      )}

      {/* Monthly Contest Banner placed cleanly AFTER primary diagnostic CTA */}
      <div className="mt-6">
        <ContestCountdownBanner />
      </div>

      {/* Interactive 15-second Daily Exam Trap Hook */}
      <DailyTrapCard />

      {/* Real Approved Student Reviews (Only shown once real reviews are approved in /admin) */}
      {approvedReviews.length > 0 && (
        <section className="mt-6 rounded-3xl bg-white border-2 border-slate-200 p-5 space-y-3 shadow-sm">
          <h2 className="text-sm sm:text-base font-black text-slate-900">
            ⭐ آراء طلاب ٣ ثانوي جربوا «مِقياس» ({approvedReviews.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {approvedReviews.slice(0, 4).map((rev) => (
              <div
                key={rev.id}
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-black text-slate-900">
                      {rev.studentName}
                    </p>
                    <p className="text-[10px] font-bold text-slate-500">
                      {rev.stream} • {rev.governorate}
                    </p>
                  </div>
                  <span className="text-xs text-amber-500">
                    {"★".repeat(rev.rating)}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-700 leading-relaxed">
                  «{rev.comment}»
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Cross-Device VIP & Account Recovery by Phone */}
      <PhoneRecoveryWidget />
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-slate-500">جاري التحميل...</div>}>
      <HomeContent />
    </Suspense>
  );
}
