import Link from "next/link";
import { ArrowRight, MessageCircle, ShieldCheck } from "lucide-react";

export default function TermsAndPrivacyPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-8 pb-20 space-y-6">
      <Link
        href="/subscribe"
        className="inline-flex items-center gap-1.5 text-xs font-black text-blue-700 hover:underline"
      >
        <ArrowRight className="w-4 h-4" />
        <span>العودة لصفحة الاشتراك</span>
      </Link>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              سياسة الاسترداد والخصوصية وشروط الاستخدام
            </h1>
            <p className="text-xs text-slate-500 font-bold">
              منصة «مِقياس» للثانوية العامة — دفعة ٢٠٢٧
            </p>
          </div>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-black text-slate-900">
            ١. ضمان استرداد الأموال ١٠٠٪ خلال ٤٨ ساعة
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-semibold">
            نؤمن بأن الطالب لا يجب أن يدفع جنيهاً إلا إذا استفاد فعلاً. إذا
            اشتركت في أي باقة على «مِقياس» ولم تشعر أنها مفيدة لك في المذاكرة أو
            تحديد نقاط ضعفك، تواصل معنا على واتساب الدعم (
            <span dir="ltr">01033667940</span>) خلال ٤٨ ساعة من التفعيل، وسيتم
            إرجاع المبلغ كاملاً إلى محفظتك الإلكترونية أو حسابك على InstaPay دون
            أي شروط معقدة.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-black text-slate-900">
            ٢. خصوصية بيانات الطالب ورقم الموبايل
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-semibold">
            نستخدم اسمك الأول ورقم موبايلك والمحافظة فقط لغرض: (أ) حفظ نتائج
            اختباراتك واشتراكك السحابي لاسترجاعها من أي جهاز، (ب) حساب ترتيبك
            داخل محافظتك، و(ج) تفعيل اشتراكك أو التواصل معك عند طلب الدعم. لا
            نبيع ولا نشارك أرقام الطلاب مع أي جهة خارجية أو معلنين مطلقاً.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-black text-slate-900">
            ٣. طبيعة المحتوى والملكية الفكرية
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-semibold">
            منصة «مِقياس» هي أداة تشخيص وتنظيم مراجعة («مش بتشرح، بتقيس»). بنك
            الأسئلة وبطاقات «الزتونة وفخاخ الوزارة» مكتوبة ومُراجعة خصيصاً
            للمنصة، بينما مقاطع الشرح المرئية مضمّنة رسمياً من القنوات العامة
            لمدرسي الثانوية العامة على يوتيوب ومحاكاة PhET العلمية المجانية مع
            نسبة الفضل الكامل لأصحابها.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-black text-slate-900">
            ٤. المسؤول عن المنصة والتواصل المباشر
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-semibold">
            القائمون على إعداد وتشغيل المنصة:{" "}
            <strong>مجموعة من زملائكم الأطباء والمهندسين</strong>. لأي شكوى أو طلب
            استرداد أو اقتراح لتطوير بنك الأسئلة، تواصل معنا مباشرة:
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-3">
            <a
              href="https://wa.me/201033667940?text=%D8%A7%D9%84%D8%B3%D9%84%D8%A7%D9%85%20%D8%B9%D9%84%D9%8A%D9%83%D9%85%D8%8C%20%D8%AA%D9%88%D8%A7%D8%B5%D9%84%20%D8%A8%D8%AE%D8%B5%D9%88%D8%B5%20%D9%85%D9%86%D8%B5%D8%A9%20%D9%85%D9%90%D9%82%D9%8A%D8%A7%D8%B3"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>واتساب الدعم المباشر: 01033667940</span>
            </a>
            <a
              href="https://www.facebook.com/share/1CXRWAAxHg/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black transition"
            >
              <span>صفحة مِقياس الرسمية على فيسبوك ↗</span>
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
