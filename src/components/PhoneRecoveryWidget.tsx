"use client";

import { useState } from "react";
import { CheckCircle2, KeyRound, Lock, Phone } from "lucide-react";
import { recoverAccountByPhone } from "@/lib/platformStore";
import { isValidEgyptianMobile } from "@/lib/phoneUtils";

interface Props {
  onRecovered?: () => void;
}

export default function PhoneRecoveryWidget({ onRecovered }: Props) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [needsPin, setNeedsPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEgyptianMobile(phone)) {
      setMsg({
        ok: false,
        text: "اكتب رقم موبايل مصري حقيقي وصحيح (١١ رقم يبدأ بـ 010 أو 011 أو 012 أو 015).",
      });
      return;
    }
    setLoading(true);
    setMsg(null);
    const res = await recoverAccountByPhone(phone, pin);
    setLoading(false);
    if (res.requiresPin) {
      setNeedsPin(true);
      setMsg({
        ok: false,
        text: pin
          ? "الكود السري (٤ أرقام) غير صحيح — جرّب تاني."
          : "الحساب ده محمي بكود سري من ٤ أرقام — اكتبه تحت عشان تسترجعه.",
      });
      return;
    }
    if (res.ok && res.student) {
      setMsg({
        ok: true,
        text: `أهلاً بيك تاني يا ${res.student.name}! تم استرجاع حسابك${
          res.student.isPremium ? " واشتراكك الـ VIP ✓" : ""
        }.`,
      });
      onRecovered?.();
      setTimeout(() => {
        window.location.reload();
      }, 900);
    } else {
      setMsg({
        ok: false,
        text: "ملقيناش حساب مسجل بالرقم ده — تأكد من الرقم أو ابدأ أول قياس مجاني فوق.",
      });
    }
  };

  return (
    <div className="mt-5 text-center">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-500 hover:text-blue-700 transition"
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>مشترك VIP أو امتحنت من جهاز تاني؟ استرجع حسابك برقمك</span>
        </button>
      ) : (
        <form
          onSubmit={handleRecover}
          className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm text-right space-y-2.5"
        >
          <p className="text-xs font-black text-slate-800">
            اكتب رقم الموبايل اللي سجلت أو حولت منه:
          </p>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="tel"
                dir="ltr"
                required
                placeholder="01012345678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-right text-sm font-bold focus:border-blue-600 focus:outline-none"
              />
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-700 text-white font-black text-xs shrink-0 transition"
            >
              {loading ? "جاري البحث..." : "استرجاع"}
            </button>
          </div>

          {needsPin && (
            <div className="relative">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                dir="ltr"
                placeholder="الكود السري (4 أرقام)"
                value={pin}
                onChange={(e) =>
                  setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                className="w-full rounded-xl border-2 border-amber-300 bg-amber-50/40 px-3 py-2 text-right text-sm font-bold focus:border-amber-600 focus:outline-none"
              />
              <Lock className="w-4 h-4 text-amber-600 absolute left-3 top-2.5" />
            </div>
          )}

          {msg && (
            <p
              className={`text-xs font-bold flex items-center gap-1 ${
                msg.ok ? "text-emerald-700" : "text-rose-600"
              }`}
            >
              {msg.ok && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
              <span>{msg.text}</span>
            </p>
          )}
        </form>
      )}
    </div>
  );
}
