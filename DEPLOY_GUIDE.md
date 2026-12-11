# دليل رفع منصة «مِقياس» أونلاين بـ صفر جنيه (Supabase + Vercel)

## الخطوة ١: تجهيز قاعدة البيانات المجانية على Supabase (دقيقتين)
1. افتح https://supabase.com وسجل بحساب جوجل أو GitHub واضغط **New Project**.
2. سمِّ المشروع `meqyas` واختار باسورد للداتابيز واضغط **Create new project**.
3. من القائمة اليسار افتح **SQL Editor** -> اضغط **New query**.
4. افتح ملف [`supabase/schema.sql`](./supabase/schema.sql) من المشروع، انسخ محتواه بالكامل، الصقه في Supabase واضغط **Run** (هتظهرلك رسالة `Success`).
5. من القائمة اليسار افتح **Project Settings (علامة الترس) -> API** وخلي الصفحة دي مفتوحة عشان تاخد منها:
   - `Project URL` (ده `NEXT_PUBLIC_SUPABASE_URL`)
   - `anon public` key (ده `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `service_role secret` key (ده `SUPABASE_SERVICE_ROLE_KEY`)

---

## الخطوة ٢: رفع الكود على GitHub ثم Vercel مجاناً (دقيقتين)
1. اعمل Repository جديد خاص (Private) على https://github.com باسم `meqyas-platform`.
2. من التيرمينال جوه فولدر المشروع شغّل السطرين دول (حط رابط مستودعك):
   ```powershell
   cd "C:\mohamed\library\google script\exam-platform"
   git remote add origin https://github.com/YOUR_USERNAME/meqyas-platform.git
   git push -u origin main
   ```
3. افتح https://vercel.com وسجل بحساب GitHub واضغط **Add New -> Project** واختار `meqyas-platform`.
4. قبل ما تدوس Deploy، افتح قسم **Environment Variables** وضيف الـ ٤ متغيرات دول:
   - `NEXT_PUBLIC_SUPABASE_URL` = رابط مشروعك في Supabase
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = مفتاح `anon` من Supabase
   - `SUPABASE_SERVICE_ROLE_KEY` = مفتاح `service_role` من Supabase
   - `ADMIN_PASSWORD` = كلمة السر القوية اللي تحب تدخل بيها إنت بس على `/admin`
5. اضغط **Deploy**! في أقل من دقيقة هتاخد لينك مجاني شغال ٢٤ ساعة مثل `https://meqyas-platform.vercel.app`.

---

## الخطوة ٣: أول حاجة تعملها بعد الرفع
1. افتح `https://رابط-موقعك.vercel.app/admin` واكتب الباسورد اللي حطيته في `ADMIN_PASSWORD`.
2. هتلاقي شارة خضراء فوق مكتوب عليها: **«متصل بـ Supabase سحابياً»**.
3. ادخل تبويب **«المحفظة والأسعار»** وحط رقم **فودافون كاش** الحقيقي بتاعك وعنوان **InstaPay** ودوس حفظ.
4. ادخل تبويب **«الإعلانات وبوستات الجروبات»** وانسخ البوستات الجاهزة وانشرها في جروبات ٣ ثانوي!
