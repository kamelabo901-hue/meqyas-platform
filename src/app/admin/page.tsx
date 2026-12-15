"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  Copy,
  Crown,
  Database,
  FileJson,
  Lock,
  LogOut,
  Megaphone,
  MessageSquareText,
  PlusCircle,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trophy,
  Users,
  Video,
  XCircle,
} from "lucide-react";
import { SUBJECTS_META } from "@/data/subjectsMeta";
import {
  addCustomQuestions,
  AdminSettings,
  getAllLessons,
  getAllQuestions,
  getCurrentStudent,
  saveAdminSettings,
  saveCurrentStudent,
  saveLessonOverride,
  syncWithCloudServer,
} from "@/lib/platformStore";
import { parseTelegramMcqText } from "@/lib/telegramQuestionParser";
import {
  ExamAttempt,
  Lesson,
  PaymentRequest,
  Question,
  SubjectId,
} from "@/types/platform";

function extractYoutubeId(input: string): string {
  const trimmed = input.trim();
  try {
    if (trimmed.includes("youtube.com/watch")) {
      const u = new URL(trimmed);
      return u.searchParams.get("v") || trimmed;
    }
    if (trimmed.includes("youtu.be/")) {
      const parts = trimmed.split("youtu.be/")[1];
      return parts.split("?")[0] || trimmed;
    }
  } catch {
    // Fallback to raw ID
  }
  return trimmed;
}

const TELEGRAM_SAMPLE_FORMAT = `س1: إذا زاد طول سلك نحاسي للضعف عند ثبوت درجة الحرارة فإن مقاومته النوعية...
أ) تزداد للضعف
ب) تقل للنصف
ج) لا تتغير *
د) تزداد لأربعة أمثالها
الشرح: المقاومة النوعية خاصية مميزة للمادة تتوقف فقط على نوع المادة ودرجة الحرارة.

س2: القوة الدافعة الكهربية لعمود تساوي فرق الجهد بين قطبيه عندما...
أ) تزداد المقاومة الداخلية
ب) تكون الدائرة مفتوحة *
ج) يحدث قصر في الدائرة
د) يمر أقصى تيار
الشرح: من قانون V = VB - Ir عند فتح الدائرة يكون I = 0 فتصبح V = VB.`;

export default function AdminDashboardPage() {
  // Auth Gate State
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [usingDefaultPassword, setUsingDefaultPassword] = useState(false);
  const [storageMode, setStorageMode] = useState<"supabase" | "local">("local");

  const [tab, setTab] = useState<
    | "payments"
    | "contest"
    | "beta"
    | "lessons"
    | "questions"
    | "marketing"
    | "settings"
  >("payments");

  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [promoCodes, setPromoCodes] = useState<
    Array<{
      code: string;
      label: string;
      durationDays: number;
      maxUses: number;
      usedByIds: string[];
      active: boolean;
      createdAt: string;
    }>
  >([]);
  const [reviews, setReviews] = useState<
    Array<{
      id: string;
      studentName: string;
      governorate: string;
      stream: string;
      rating: number;
      comment: string;
      status: "pending" | "approved" | "rejected";
      createdAt: string;
    }>
  >([]);
  const [newPromoCode, setNewPromoCode] = useState("MEQYAS-BETA2027");
  const [newPromoLabel, setNewPromoLabel] = useState("جولة Beta (شهر VIP مجاني)");
  const [newPromoDays, setNewPromoDays] = useState(30);
  const [newPromoMaxUses, setNewPromoMaxUses] = useState(100);
  const [contestRegs, setContestRegs] = useState<
    Array<{
      contestId: string;
      fullName: string;
      phone: string;
      stream: string;
      governorate: string;
      registeredAt: string;
    }>
  >([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [isDemoPremium, setIsDemoPremium] = useState(false);
  const [loadingDash, setLoadingDash] = useState(false);
  const [toast, setToast] = useState("");

  // Lesson Editor State
  const [editSubject, setEditSubject] = useState<SubjectId>("physics");
  const [editingLessonId, setEditingLessonId] = useState<string>("");
  const [teacherName, setTeacherName] = useState("");
  const [youtubeInput, setYoutubeInput] = useState("");
  const [startSec, setStartSec] = useState(120);
  const [endSec, setEndSec] = useState(540);
  const [phetInput, setPhetInput] = useState("");

  // Question Importer State
  const [qSubject, setQSubject] = useState<SubjectId>("physics");
  const [qLessonId, setQLessonId] = useState<string>("phys-l1");
  const [qPhase, setQPhase] = useState<"diagnostic" | "remedial">("remedial");
  const [qText, setQText] = useState("");
  const [qOpts, setQOpts] = useState(["", "", "", ""]);
  const [qCorrect, setQCorrect] = useState(0);
  const [qExp, setQExp] = useState("");
  const [telegramRawText, setTelegramRawText] = useState("");
  const [bulkJson, setBulkJson] = useState("");

  const showMessage = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  };

  const loadDashboardFromServer = useCallback(async () => {
    setLoadingDash(true);
    try {
      await syncWithCloudServer();
      const res = await fetch("/api/admin/dashboard", { cache: "no-store" });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as {
          payments: PaymentRequest[];
          attempts: ExamAttempt[];
          contestRegistrations?: Array<{
            contestId: string;
            fullName: string;
            phone: string;
            stream: string;
            governorate: string;
            registeredAt: string;
          }>;
          promoCodes?: typeof promoCodes;
          reviews?: typeof reviews;
          settings: AdminSettings;
          storageMode: "supabase" | "local";
        };
        setPayments(data.payments || []);
        setAttempts(data.attempts || []);
        setContestRegs(data.contestRegistrations || []);
        setPromoCodes(data.promoCodes || []);
        setReviews(data.reviews || []);
        setSettings(data.settings);
        setStorageMode(data.storageMode);
      }
      setLessons(getAllLessons());
      setTotalQuestions(getAllQuestions().length);
      setIsDemoPremium(getCurrentStudent()?.isPremium ?? false);
    } finally {
      setLoadingDash(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/admin/auth", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setUsingDefaultPassword(Boolean(data.usingDefaultPassword));
        setStorageMode(data.storageMode || "local");
        if (data.authenticated) {
          setAuthenticated(true);
          loadDashboardFromServer();
        }
      })
      .finally(() => setCheckingAuth(false));
  }, [loadDashboardFromServer]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    const res = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: passwordInput }),
    });
    if (!res.ok) {
      setLoginError("كلمة السر غير صحيحة!");
      return;
    }
    setPasswordInput("");
    setAuthenticated(true);
    loadDashboardFromServer();
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
  };

  const handleSelectLessonToEdit = (lesson: Lesson) => {
    setEditingLessonId(lesson.id);
    setTeacherName(lesson.teacherName);
    setYoutubeInput(lesson.youtubeId);
    setStartSec(lesson.startSeconds);
    setEndSec(lesson.endSeconds);
    setPhetInput(lesson.phetUrl || "");
  };

  const handleSaveLessonVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLessonId) return;
    const patch: Partial<Lesson> = {
      teacherName,
      youtubeId: extractYoutubeId(youtubeInput),
      startSeconds: Number(startSec) || 0,
      endSeconds: Number(endSec) || 600,
      phetUrl: phetInput.trim() || undefined,
    };
    saveLessonOverride(editingLessonId, patch);
    await fetch("/api/admin/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_lesson_override",
        lessonId: editingLessonId,
        patch,
      }),
    });
    await loadDashboardFromServer();
    showMessage("تم تحديث فيديو الدرس ومحاكاة PhET لكل الطلاب!");
  };

  const pushQuestionsToCloud = async (newQs: Question[]) => {
    addCustomQuestions(newQs);
    await fetch("/api/admin/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_questions",
        questions: newQs,
      }),
    });
    await loadDashboardFromServer();
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qText.trim() || qOpts.some((o) => !o.trim())) return;
    const newQ: Question = {
      id: `custom-${Date.now()}`,
      subjectId: qSubject,
      lessonId: qLessonId,
      phase: qPhase,
      difficulty: "medium",
      text: qText.trim(),
      options: qOpts.map((o) => o.trim()),
      correctIndex: qCorrect,
      explanation: qExp.trim() || "راجع قاعدة الدرس في كروت الملخص.",
    };
    await pushQuestionsToCloud([newQ]);
    setQText("");
    setQOpts(["", "", "", ""]);
    setQExp("");
    showMessage("تم إضافة السؤال لبنك الأسئلة السحابي!");
  };

  const handleTelegramTextImport = async () => {
    const parsed = parseTelegramMcqText({
      rawText: telegramRawText,
      subjectId: qSubject,
      lessonId: qLessonId,
      phase: qPhase,
    });
    if (parsed.length === 0) {
      showMessage(
        "لم يتم التعرف على أسئلة مكتملة — تأكد من وجود السؤال وتحته ٤ اختيارات."
      );
      return;
    }
    await pushQuestionsToCloud(parsed);
    setTelegramRawText("");
    showMessage(`تم تحويل ورفع ${parsed.length} سؤال لكل الطلاب فوراً!`);
  };

  const handleBulkImport = async () => {
    try {
      const parsed = JSON.parse(bulkJson);
      if (!Array.isArray(parsed)) {
        showMessage("الملف لازم يكون JSON Array من الأسئلة.");
        return;
      }
      await pushQuestionsToCloud(parsed as Question[]);
      setBulkJson("");
      showMessage(`تم استيراد ${parsed.length} سؤال دفعة واحدة!`);
    } catch {
      showMessage("خطأ في صيغة JSON — تأكد من الأقواس والفواصل.");
    }
  };

  const toggleDemoVip = () => {
    const cur = getCurrentStudent();
    const nextVip = !isDemoPremium;
    saveCurrentStudent({
      id: cur?.id || "stu-admin-test",
      name: cur?.name || "حساب تجربة المالك",
      email: cur?.email || "owner@meqyas.local",
      phone: cur?.phone || "01000000000",
      governorate: cur?.governorate || "القاهرة",
      stream: cur?.stream || "science_bio",
      isPremium: nextVip,
      createdAt: cur?.createdAt || new Date().toISOString(),
    });
    setIsDemoPremium(nextVip);
    showMessage(
      nextVip
        ? "تم تفعيل VIP مؤقتاً على متصفحك للمعاينة!"
        : "تم إرجاع متصفحك للوضع المجاني."
    );
  };

  if (checkingAuth) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center font-bold text-slate-600">
        جاري التحقق من صلاحيات الإدارة...
      </div>
    );
  }

  // Secure Password Gate
  if (!authenticated) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl p-7 border border-slate-200 shadow-xl">
          <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-black text-slate-900 mb-1">
            دخول إدارة منصة «مِقياس»
          </h1>
          <p className="text-xs text-slate-500 mb-5">
            هذه الصفحة خاصة بصاحب المنصة فقط ومحمية بكلمة سر على السيرفر.
          </p>

          {usingDefaultPassword && (
            <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
              🔑 وضع التشغيل المحلي: كلمة السر الافتراضية للتجربة هي{" "}
              <code className="bg-white px-1.5 py-0.5 rounded border">
                meqyas2027
              </code>{" "}
              (تتغير تلقائياً من متغير <code>ADMIN_PASSWORD</code> عند الرفع على
              Vercel).
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                كلمة سر الأدمن
              </label>
              <input
                type="password"
                required
                dir="ltr"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••••"
                className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-sm font-bold focus:border-indigo-600 focus:outline-none"
              />
            </div>

            {loginError && (
              <p className="text-xs font-bold text-rose-600 bg-rose-50 p-2.5 rounded-xl">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm transition"
            >
              تسجيل الدخول للوحة الإدارة
            </button>
          </form>
        </div>
      </div>
    );
  }

  const subjectLessons = lessons.filter((l) => l.subjectId === editSubject);
  const qSubjectLessons = lessons.filter((l) => l.subjectId === qSubject);
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://meqyas.app";

  const adTemplates = [
    {
      badge: "بوست جروبات تليجرام وفيسبوك (ترافيك مجاني ٠ جنيه)",
      title: "تحدي ترتيب المحافظة في الفيزياء",
      body: `يا جماعة حد جرب تحدي الفيزياء بتاع منصة «مِقياس»؟ 🔥\nمش منصة شرح خالص.. بتدخلك ٢٠ سؤال في ١٥ دقيقة من غير تسجيل ممل، وتطلعلك ترتيبك الحقيقي وسط طلاب محافظتك بالعدد، وتقولك إنت واقع في أنهي ٣ دروس بالظبط وتفتحلك تجربة PhET عليهم!\n\nادخل شوف ترتيبك الكام على محافظتك من هنا:\n${origin}/?subject=physics`,
    },
    {
      badge: "بوست جروبات الكيمياء",
      title: "كشف ثغرات الكيمياء من الانتقالية للعضوية",
      body: `لو بتذاكر كيمياء وبردو بتغلط في التريكات.. المشكلة مش في الشرح، المشكلة إنك مش عارف أنهي ٣ دروس بالظبط اللي بيضيعوا درجاتك!\n\nامتحان تشخيصي مجاني (١٥ دقيقة) هيطلعلك ترتيبك على محافظتك وأضعف ٣ دروس عندك:\n${origin}/?subject=chemistry`,
    },
    {
      badge: "إعلان ممول ريلز / تيك توك (١٥ ثانية)",
      title: "سكريبت فيديو قصير للعربي والفيزياء",
      body: `[أول ٣ ثواني - Hook]: تفتكر ترتيبك الكام في العربي أو الفيزياء على محافظتك لو امتحنت دلوقتي؟\n[المشكلة]: أكبر غلطة في ٣ ثانوي إنك تتفرج على شرح بالساعات في دروس إنت أصلاً عارفها، وتسيب الـ ٣ دروس اللي بيضيعوا درجاتك.\n[الحل - مِقياس]: ادخل على «مِقياس».. منصة مش بتشرح، بتقيس! ٢٠ سؤال في ١٥ دقيقة مجاناً، هتعرف ترتيبك وسط طلاب محافظتك، وهتطلعلك الـ ٣ دروس اللي واقع فيهم وعلاجهم فوراً.\n[الرابط]: ${origin}/?subject=arabic`,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black bg-indigo-100 text-indigo-800 px-3 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              لوحة تحكم المالك المؤمّنة
            </span>
            {storageMode === "supabase" ? (
              <span className="inline-flex items-center gap-1 text-xs font-black bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
                <Cloud className="w-3.5 h-3.5" />
                متصل بـ Supabase سحابياً
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-bold bg-amber-100 text-amber-900 px-3 py-1 rounded-full">
                <Database className="w-3.5 h-3.5" />
                وضع السيرفر المحلي (جاهز لربط Supabase)
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            إدارة الاشتراكات، بنك الأسئلة، والإعلانات
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadDashboardFromServer}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loadingDash ? "animate-spin" : ""}`}
            />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={toggleDemoVip}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-black text-xs border-2 transition ${
              isDemoPremium
                ? "bg-amber-100 border-amber-400 text-amber-950"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Crown className="w-3.5 h-3.5 text-amber-500" />
            <span>{isDemoPremium ? "معاينة: VIP" : "معاينة: مجاني"}</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-black"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>خروج</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="mb-5 p-3.5 rounded-2xl bg-emerald-600 text-white font-bold text-xs sm:text-sm shadow-md">
          ✓ {toast}
        </div>
      )}

      {/* Quick KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <p className="text-xs text-slate-500 font-bold">إجمالي بنك الأسئلة</p>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {totalQuestions} سؤال
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <p className="text-xs text-slate-500 font-bold">الدروس المربوطة</p>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {lessons.length} درس
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <p className="text-xs text-slate-500 font-bold">إجمالي الامتحانات</p>
          <p className="text-2xl font-black text-blue-600 mt-1">
            {attempts.length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <p className="text-xs text-slate-500 font-bold">طلبات تفعيل معلقة</p>
          <p className="text-2xl font-black text-amber-600 mt-1">
            {payments.filter((p) => p.status === "pending").length}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-6">
        {[
          { id: "payments", label: "طلبات الدفع والطلاب", icon: Users },
          {
            id: "contest",
            label: `المسابقة (${contestRegs.length})`,
            icon: Trophy,
          },
          {
            id: "beta",
            label: `أكواد Beta والآراء (${reviews.filter((r) => r.status === "pending").length})`,
            icon: ShieldCheck,
          },
          { id: "questions", label: "استيراد أسئلة تليجرام", icon: PlusCircle },
          { id: "lessons", label: "فيديوهات اليوتيوب وPhET", icon: Video },
          {
            id: "marketing",
            label: "الإعلانات وبوستات الجروبات",
            icon: Megaphone,
          },
          { id: "settings", label: "المحفظة والأسعار", icon: Settings },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() =>
                setTab(
                  t.id as
                    | "payments"
                    | "contest"
                    | "beta"
                    | "lessons"
                    | "questions"
                    | "marketing"
                    | "settings"
                )
              }
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm border-2 shrink-0 transition ${
                tab === t.id
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB: Beta VIP Promo Codes & Real Student Reviews */}
      {tab === "beta" && (
        <div className="space-y-6">
          {/* Promo Codes Creator + List */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
            <h2 className="font-black text-lg text-slate-900">
              🎟️ إدارة أكواد دعوة Beta وتفعيل VIP المجاني
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                dir="ltr"
                value={newPromoCode}
                onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
                placeholder="MEQYAS-BETA2027"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-black"
              />
              <input
                type="text"
                value={newPromoLabel}
                onChange={(e) => setNewPromoLabel(e.target.value)}
                placeholder="وصف الكود"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
              />
              <input
                type="number"
                value={newPromoDays}
                onChange={(e) => setNewPromoDays(Number(e.target.value) || 30)}
                placeholder="عدد الأيام (30)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  value={newPromoMaxUses}
                  onChange={(e) =>
                    setNewPromoMaxUses(Number(e.target.value) || 50)
                  }
                  placeholder="الحد الأقصى"
                  className="w-24 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const res = await fetch("/api/admin/dashboard", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "create_promo",
                        promo: {
                          code: newPromoCode,
                          label: newPromoLabel,
                          durationDays: newPromoDays,
                          maxUses: newPromoMaxUses,
                        },
                      }),
                    });
                    const d = (await res.json()) as {
                      ok?: boolean;
                      error?: string;
                    };
                    if (!res.ok || !d.ok) {
                      showMessage(d.error || "تعذر إنشاء الكود");
                      return;
                    }
                    showMessage(`تم إنشاء الكود ${newPromoCode} بنجاح!`);
                    loadDashboardFromServer();
                  }}
                  className="flex-1 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs"
                >
                  إنشاء كود
                </button>
              </div>
            </div>

            {promoCodes.length === 0 ? (
              <p className="text-xs text-slate-500">
                لسه مفيش أكواد — اضغط «إنشاء كود» عشان تعمل كود جولة Beta (١٠٠ طالب لمدة ٣٠ يوم) وتوزعه!
              </p>
            ) : (
              <div className="space-y-2">
                {promoCodes.map((p) => (
                  <div
                    key={p.code}
                    className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span
                        className="font-black text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200 ml-2"
                        dir="ltr"
                      >
                        {p.code}
                      </span>
                      <span className="font-bold text-slate-700">{p.label}</span>
                      <p className="text-[11px] text-slate-500 mt-1">
                        المدة: {p.durationDays} يوم • المستخدم:{" "}
                        <strong>
                          {p.usedByIds.length} / {p.maxUses}
                        </strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const link = `${window.location.origin}/subscribe?promo=${encodeURIComponent(p.code)}`;
                          await navigator.clipboard.writeText(link);
                          showMessage(`تم نسخ لينك الدعوة المباشر: ${link}`);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs transition"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ لينك الدعوة</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/admin/dashboard", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              action: "toggle_promo",
                              promoCode: p.code,
                              promoActive: !p.active,
                            }),
                          });
                          loadDashboardFromServer();
                        }}
                        className={`px-3 py-1.5 rounded-xl font-black text-xs ${
                          p.active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {p.active ? "مفعّل ✓ (اضغط للإيقاف)" : "متوقف (اضغط للتفعيل)"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Real Student Reviews Moderation */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
            <h2 className="font-black text-lg text-slate-900">
              ⭐ مراجعة واعتماد آراء الطلاب الحقيقية ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-xs text-slate-500">
                لا توجد تقييمات واردة من الطلاب بعد.
              </p>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-black text-slate-900">
                          {rev.studentName}
                        </span>
                        <span className="text-slate-500 font-bold">
                          ({rev.stream} • {rev.governorate})
                        </span>
                        <span className="text-amber-500 font-black">
                          {"★".repeat(rev.rating)}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-700">
                        «{rev.comment}»
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {rev.status !== "approved" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch("/api/admin/dashboard", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                action: "update_review",
                                reviewId: rev.id,
                                reviewStatus: "approved",
                              }),
                            });
                            showMessage("تم نشر رأي الطالب على صفحة الاشتراك ✓");
                            loadDashboardFromServer();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-black text-xs"
                        >
                          نشر الرأي ✓
                        </button>
                      )}
                      {rev.status !== "rejected" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch("/api/admin/dashboard", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                action: "update_review",
                                reviewId: rev.id,
                                reviewStatus: "rejected",
                              }),
                            });
                            loadDashboardFromServer();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-rose-100 text-rose-700 font-black text-xs"
                        >
                          إخفاء
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: Contest Registrations */}
      {tab === "contest" && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-black text-lg text-slate-900">
                المسجلون في المسابقة الشهرية ({contestRegs.length} طالب)
              </h2>
              <p className="text-xs font-bold text-slate-500">
                تقدر تصدّر قائمة الأرقام كملف Excel/CSV لتذكيرهم قبل موعد المسابقة بساعة.
              </p>
            </div>
            {contestRegs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const header = "الاسم,رقم الواتساب,الشعبة,المحافظة,تاريخ التسجيل";
                  const rows = contestRegs.map(
                    (r) =>
                      `"${r.fullName.replace(/"/g, '""')}","${r.phone}","${
                        r.stream === "science_math" ? "علمي رياضة" : "علمي علوم"
                      }","${r.governorate}","${r.registeredAt}"`
                  );
                  const csv = "\uFEFF" + [header, ...rows].join("\n");
                  const blob = new Blob([csv], {
                    type: "text/csv;charset=utf-8;",
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "meqyas-contest-registrations.csv";
                  a.click();
                  URL.revokeObjectURL(url);
                  showMessage("تم تحميل ملف المسجلين CSV بنجاح!");
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs"
              >
                تحميل CSV للإكسل
              </button>
            )}
          </div>

          {contestRegs.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              لا يوجد مسجلون في المسابقة حتى الآن.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-black">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">الاسم</th>
                    <th className="py-2.5 px-3">الواتساب</th>
                    <th className="py-2.5 px-3">الشعبة</th>
                    <th className="py-2.5 px-3">المحافظة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {contestRegs.map((r, i) => (
                    <tr key={`${r.phone}-${i}`} className="font-bold text-slate-800">
                      <td className="py-2.5 px-3 text-slate-400">{i + 1}</td>
                      <td className="py-2.5 px-3">{r.fullName}</td>
                      <td className="py-2.5 px-3" dir="ltr">
                        {r.phone}
                      </td>
                      <td className="py-2.5 px-3">
                        {r.stream === "science_math" ? "علمي رياضة" : "علمي علوم"}
                      </td>
                      <td className="py-2.5 px-3">{r.governorate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 1: Payments & Student Attempts */}
      {tab === "payments" && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200">
            <h2 className="font-black text-lg text-slate-900 mb-4">
              طلبات التفعيل الواردة من موبايلات الطلاب
            </h2>

            {payments.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-500 py-6 text-center">
                لا توجد طلبات دفع حتى الآن. أي طالب هيبعت طلب تحويل من موبايله
                هيظهر هنا فوراً!
              </p>
            ) : (
              <div className="space-y-3">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-sm text-slate-900">
                          {p.studentName}
                        </span>
                        <span className="text-xs font-bold bg-slate-100 px-2 py-0.5 rounded-full">
                          {p.governorate}
                        </span>
                        <span
                          className="text-xs font-bold text-blue-700"
                          dir="ltr"
                        >
                          {p.phone}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {p.planName} ({p.amountEgp} ج.م) • عبر{" "}
                        {p.method === "vodafone_cash"
                          ? "فودافون كاش"
                          : "انستاباي"}{" "}
                        • المرجع: <strong>{p.senderReference}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {p.status === "pending" ? (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch("/api/admin/dashboard", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "update_payment",
                                  paymentId: p.id,
                                  status: "approved",
                                }),
                              });
                              await loadDashboardFromServer();
                              showMessage(
                                `تم تفعيل اشتراك الطالب ${p.studentName} على تليفونه!`
                              );
                            }}
                            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>تفعيل الاشتراك</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch("/api/admin/dashboard", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "update_payment",
                                  paymentId: p.id,
                                  status: "rejected",
                                }),
                              });
                              await loadDashboardFromServer();
                            }}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>رفض</span>
                          </button>
                        </>
                      ) : (
                        <span
                          className={`text-xs font-black px-3 py-1 rounded-full ${
                            p.status === "approved"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {p.status === "approved" ? "✓ مفعل VIP" : "مرفوض"}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl p-6 border border-slate-200">
            <h2 className="font-black text-lg text-slate-900 mb-4">
              آخر الطلاب اللي امتحنوا على المنصة
            </h2>
            {attempts.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-500 py-4 text-center">
                لسه مفيش محاولات مسجلة في قاعدة البيانات.
              </p>
            ) : (
              <div className="space-y-2.5">
                {attempts.slice(0, 20).map((a) => (
                  <div
                    key={a.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs sm:text-sm"
                  >
                    <div>
                      <span className="font-black text-slate-900">
                        {a.studentName}
                      </span>{" "}
                      <span className="text-slate-500">
                        ({a.governorate} • {a.subjectId})
                      </span>
                    </div>
                    <span className="font-black text-blue-700">
                      {a.score} / {a.total}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Questions Importer */}
      {tab === "questions" && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-5 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ١. اختار المادة
              </label>
              <select
                value={qSubject}
                onChange={(e) => {
                  const nextSub = e.target.value as SubjectId;
                  setQSubject(nextSub);
                  const firstL = lessons.find((l) => l.subjectId === nextSub);
                  if (firstL) setQLessonId(firstL.id);
                }}
                className="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold"
              >
                <option value="physics">الفيزياء</option>
                <option value="chemistry">الكيمياء</option>
                <option value="arabic">اللغة العربية</option>
                <option value="english">اللغة الإنجليزية</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ٢. اختار الدرس المرتبط بالأسئلة
              </label>
              <select
                value={qLessonId}
                onChange={(e) => setQLessonId(e.target.value)}
                className="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold"
              >
                {qSubjectLessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ٣. نوع الامتحان
              </label>
              <select
                value={qPhase}
                onChange={(e) =>
                  setQPhase(e.target.value as "diagnostic" | "remedial")
                }
                className="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold"
              >
                <option value="remedial">بنك العلاج والامتحانات الذكية</option>
                <option value="diagnostic">الامتحان التشخيصي (الـ ٢٠ سؤال)</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border-2 border-blue-200 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <MessageSquareText className="w-5 h-5 text-blue-600" />
                <h2 className="font-black text-base sm:text-lg text-slate-900">
                  لصق أسئلة نصية مباشرة من تليجرام / ملازم (بدون كود!)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setTelegramRawText(TELEGRAM_SAMPLE_FORMAT)}
                className="text-xs font-extrabold text-blue-600 hover:underline"
              >
                تجربة نموذج جاهز
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-3 leading-relaxed">
              انسخ الأسئلة من تليجرام وحط نجمة <code>*</code> جنب الاختيار الصح
              (أو سطر <code>الإجابة: ب</code>)، وافصل بين كل سؤال والتاني بسطر
              فاضي، وهتترفع سحابياً لكل الطلاب فوراً!
            </p>

            <textarea
              rows={9}
              value={telegramRawText}
              onChange={(e) => setTelegramRawText(e.target.value)}
              placeholder={TELEGRAM_SAMPLE_FORMAT}
              className="w-full rounded-2xl border-2 border-slate-200 p-3.5 text-xs sm:text-sm font-bold bg-slate-50 focus:bg-white focus:border-blue-600 focus:outline-none"
            />

            <button
              type="button"
              onClick={handleTelegramTextImport}
              className="mt-3 w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm shadow-md shadow-blue-600/20 transition"
            >
              تحويل النص ورفعه لبنك الأسئلة السحابي فوراً
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <form
              onSubmit={handleAddQuestion}
              className="bg-white rounded-3xl p-6 border border-slate-200 space-y-3.5"
            >
              <h2 className="font-black text-base text-slate-900">
                أو إضافة سؤال واحد يدوياً
              </h2>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  نص السؤال
                </label>
                <textarea
                  rows={2}
                  required
                  value={qText}
                  onChange={(e) => setQText(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  الاختيارات الأربعة (حدد الإجابة الصح)
                </label>
                {qOpts.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="correctOpt"
                      checked={qCorrect === idx}
                      onChange={() => setQCorrect(idx)}
                    />
                    <input
                      type="text"
                      required
                      placeholder={`الاختيار ${idx + 1}`}
                      value={opt}
                      onChange={(e) => {
                        const copy = [...qOpts];
                        copy[idx] = e.target.value;
                        setQOpts(copy);
                      }}
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold"
                    />
                  </div>
                ))}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  تفسير الإجابة الصح
                </label>
                <input
                  type="text"
                  value={qExp}
                  onChange={(e) => setQExp(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-blue-700 text-white font-black text-xs sm:text-sm"
              >
                إضافة السؤال للبنك
              </button>
            </form>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <FileJson className="w-5 h-5 text-indigo-600" />
                  <h2 className="font-black text-base text-slate-900">
                    استيراد ملف JSON كامل
                  </h2>
                </div>
                <textarea
                  rows={9}
                  dir="ltr"
                  value={bulkJson}
                  onChange={(e) => setBulkJson(e.target.value)}
                  placeholder='[{"id":"q-1","subjectId":"physics","lessonId":"phys-l1","phase":"remedial","difficulty":"medium","text":"...","options":["1","2","3","4"],"correctIndex":0,"explanation":"..."}]'
                  className="w-full rounded-2xl border border-slate-300 p-3 font-mono text-xs bg-slate-50"
                />
              </div>
              <button
                type="button"
                onClick={handleBulkImport}
                className="mt-4 w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs sm:text-sm"
              >
                استيراد JSON دفعة واحدة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Lesson Videos & PhET */}
      {tab === "lessons" && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200">
          <h2 className="font-black text-lg text-slate-900 mb-2">
            ربط فيديوهات المدرسين (بوقت البداية والنهاية) ومحاكاة PhET
          </h2>
          <div className="flex gap-2 mb-5">
            {SUBJECTS_META.filter((s) => s.available).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setEditSubject(s.id);
                  setEditingLessonId("");
                }}
                className={`px-4 py-2 rounded-xl text-xs font-black border ${
                  editSubject === s.id
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-slate-50 text-slate-700 border-slate-200"
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pl-1">
              {subjectLessons.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => handleSelectLessonToEdit(l)}
                  className={`w-full text-right p-3.5 rounded-2xl border-2 transition ${
                    editingLessonId === l.id
                      ? "border-indigo-600 bg-indigo-50/50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <p className="font-black text-sm text-slate-900">{l.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {l.teacherName} • ({l.startSeconds}ث إلى {l.endSeconds}ث)
                  </p>
                </button>
              ))}
            </div>

            {editingLessonId ? (
              <form
                onSubmit={handleSaveLessonVideo}
                className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3.5"
              >
                <h3 className="font-black text-sm text-indigo-900">
                  تعديل مصادر الدرس المحدد
                </h3>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    اسم المدرس
                  </label>
                  <input
                    type="text"
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    لينك فيديو اليوتيوب أو الـ Video ID
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={youtubeInput}
                    onChange={(e) => setYoutubeInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ثانية البداية (Start)
                    </label>
                    <input
                      type="number"
                      value={startSec}
                      onChange={(e) => setStartSec(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ثانية النهاية (End)
                    </label>
                    <input
                      type="number"
                      value={endSec}
                      onChange={(e) => setEndSec(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    لينك محاكاة PhET
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={phetInput}
                    onChange={(e) => setPhetInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm"
                >
                  حفظ التعديلات سحابياً
                </button>
              </form>
            ) : (
              <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 flex items-center justify-center text-xs font-bold text-slate-500">
                اضغط على أي درس على اليمين لتعديل فيديو اليوتيوب أو PhET
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Marketing Kit */}
      {tab === "marketing" && (
        <div className="space-y-4">
          <div className="bg-indigo-950 text-white rounded-3xl p-6">
            <h2 className="font-black text-lg mb-1">
              كتالوج التسويق بـ صفر جنيه + سكريبتات الإعلانات
            </h2>
            <p className="text-xs sm:text-sm text-indigo-200">
              الروابط بتحدث نفسها تلقائياً على الدومين بتاعك أول ما ترفع الموقع
              على Vercel!
            </p>
          </div>

          {/* Ready-to-copy Beta Launch & Contest Posts (Explicitly Science Track Only) */}
          <div className="bg-white rounded-3xl p-6 border-2 border-emerald-200 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-black bg-emerald-100 text-emerald-900 px-2.5 py-0.5 rounded-full">
                  بوست إطلاق جولة Beta (١٠٠ طالب VIP مجاناً)
                </span>
                <h3 className="font-black text-base text-slate-900 mt-1">
                  بوست جروبات التليجرام والفيسبوك (علمي علوم ورياضة فقط)
                </h3>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const origin =
                    typeof window !== "undefined" ? window.location.origin : "";
                  const betaPost = `🎯 لطلاب ٣ ثانوي (علمي علوم وعلمي رياضة فقط — دفعة ٢٠٢٧)!\n\nتايه وسط محاضرات ٤ ساعات ومش عارف إنت واقع في أنهي درس بالظبط؟\nمنصة «مِقياس» مش بتشرح.. بتقيس!\n\n✅ امتحان تشخيصي مجاني (٢٠ سؤال في ١٥ دقيقة) يكشفلك أضعف ٣ دروس + ترتيبك الحقيقي في محافظتك\n✅ فوق ١,٢٢٠ سؤال وزارة مفسّر + دفتر أخطائي التلقائي + خطة إنقاذ ٧ أيام\n✅ جولة Beta مجانية: أول ١٠٠ طالب ليهم شهر VIP مجاني بالكامل بكود: MEQYAS-BETA2027\n🏆 وكمان مسابقة ١٥ يناير ٢٠٢٧ المجانية بجوائز ١,٠٠٠ ج.م كاش!\n\nجرّب مستواك الآن من غير تسجيل:\n${origin}`;
                  await navigator.clipboard.writeText(betaPost);
                  showMessage("تم نسخ بوست إطلاق الـ Beta بالرابط والكود!");
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ بوست الـ Beta</span>
              </button>
            </div>
            <p className="text-xs font-semibold text-slate-600">
              يتضمن تحديد الشعبة (علمي علوم وعلمي رياضة فقط) لمنع هدر الإعلانات على أدبي + كود التفعيل المجاني <code>MEQYAS-BETA2027</code>.
            </p>
          </div>

          {adTemplates.map((ad, i) => (
            <div
              key={i}
              className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <span className="text-[11px] font-black bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full">
                    {ad.badge}
                  </span>
                  <h3 className="font-black text-base text-slate-900 mt-1">
                    {ad.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(ad.body);
                    showMessage("تم نسخ نص الإعلان بالرابط المباشر!");
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-blue-700 text-white text-xs font-black transition"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ النص والرابط</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-slate-700 bg-slate-50 p-4 rounded-2xl border border-slate-200 leading-relaxed">
                {ad.body}
              </pre>
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: Payment & Ranking Settings */}
      {tab === "settings" && settings && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 max-w-xl">
          <h2 className="font-black text-lg text-slate-900 mb-4">
            إعدادات الدفع والأسعار والترتيب (تسمّع عند كل الطلاب فوراً)
          </h2>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                رقم محفظة فودافون كاش لاستقبال الاشتراكات
              </label>
              <input
                type="text"
                dir="ltr"
                value={settings.vodafoneCashNumber}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    vodafoneCashNumber: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                رابط أو عنوان انستاباي (InstaPay Link / IPA)
              </label>
              <input
                type="text"
                dir="ltr"
                value={settings.instapayAddress}
                onChange={(e) =>
                  setSettings({ ...settings, instapayAddress: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                رقم واتساب الدعم الفني والتفعيل السريع
              </label>
              <input
                type="text"
                dir="ltr"
                value={settings.supportWhatsapp || "01033667940"}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    supportWhatsapp: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  سعر الاشتراك الشهري (ج.م)
                </label>
                <input
                  type="number"
                  value={settings.monthlyPriceEgp}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      monthlyPriceEgp: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  سعر باقة الترم (ج.م)
                </label>
                <input
                  type="number"
                  value={settings.termPriceEgp}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      termPriceEgp: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.useBenchmarkCohort}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    useBenchmarkCohort: e.target.checked,
                  })
                }
                className="w-4 h-4"
              />
              <span className="text-xs font-bold text-slate-700">
                تفعيل بيانات المقارنة المعيارية للمحافظات
              </span>
            </label>

            <button
              type="button"
              onClick={async () => {
                saveAdminSettings(settings);
                await fetch("/api/admin/dashboard", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "save_settings",
                    settings,
                  }),
                });
                showMessage("تم حفظ ونشر أرقام المحفظة والأسعار لكل الطلاب!");
              }}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm"
            >
              حفظ ونشر الإعدادات
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
