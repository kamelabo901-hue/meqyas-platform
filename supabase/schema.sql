-- مخطط قاعدة بيانات منصة «مِقياس» الكامل والمؤمّن على Supabase (PostgreSQL)
-- ١. افتح مشروعك المجاني على https://supabase.com
-- ٢. ادخل على SQL Editor -> New Query
-- ٣. انسخ هذا الملف بالكامل واضغط Run

create table if not exists public.students (
  id text primary key,
  name text not null,
  email text,
  phone text not null,
  governorate text not null,
  stream text not null default 'science_bio',
  is_premium boolean not null default false,
  pin_hash text,
  active_session_token text,
  referral_code text unique,
  referred_by text,
  successful_referrals integer not null default 0,
  vip_expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- ترقية الجداول القائمة تلقائياً عند إعادة تشغيل الملف
alter table public.students add column if not exists pin_hash text;
alter table public.students add column if not exists active_session_token text;
alter table public.students add column if not exists trial_used boolean not null default false;

create index if not exists idx_students_phone on public.students (phone);
create index if not exists idx_students_email on public.students (email);
create index if not exists idx_students_ref_code on public.students (referral_code);

create table if not exists public.referrals (
  id text primary key,
  referrer_code text not null,
  referee_student_id text not null,
  referee_name text not null,
  referee_phone text not null,
  created_at timestamptz not null default now(),
  unique (referrer_code, referee_phone)
);

create index if not exists idx_referrals_code on public.referrals (referrer_code);

create table if not exists public.exam_attempts (
  id text primary key,
  student_id text,
  student_name text not null,
  governorate text not null,
  stream text not null,
  subject_id text not null,
  score integer not null,
  total integer not null,
  time_taken_seconds integer not null,
  question_ids jsonb not null default '[]'::jsonb,
  answers jsonb not null default '{}'::jsonb,
  weakest_three_lesson_ids jsonb not null default '[]'::jsonb,
  lesson_breakdown jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_attempts_gov_subject_score
  on public.exam_attempts (subject_id, governorate, score desc);

create table if not exists public.payment_requests (
  id text primary key,
  student_id text not null,
  student_name text not null,
  phone text not null,
  governorate text not null,
  method text not null check (method in ('vodafone_cash', 'instapay')),
  sender_reference text not null,
  plan_name text not null,
  amount_egp numeric not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists idx_payments_status on public.payment_requests (status, created_at desc);
create index if not exists idx_payments_phone on public.payment_requests (phone);

-- جدول الإعدادات السحابية والأسئلة المضافة من لوحة الإدارة وتعديلات الفيديوهات
create table if not exists public.platform_config (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- جدول تسجيلات المسابقة الشهرية (منع التكرار برقم الموبايل لكل مسابقة)
create table if not exists public.contest_registrations (
  id text primary key,
  contest_id text not null,
  full_name text not null,
  phone text not null,
  stream text not null default 'science_bio',
  governorate text not null,
  registered_at timestamptz not null default now(),
  unique (contest_id, phone)
);

create index if not exists idx_contest_regs_contest
  on public.contest_registrations (contest_id, registered_at desc);

-- جدول أكواد التفعيل والخصم VIP (Beta / دعوات)
create table if not exists public.promo_codes (
  code text primary key,
  label text not null,
  duration_days integer not null default 30,
  max_uses integer not null default 50,
  used_by_ids jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- جدول تقييمات وآراء الطلاب الحقيقية (تخضع لموافقة الإدارة قبل النشر)
create table if not exists public.student_reviews (
  id text primary key,
  student_name text not null,
  governorate text not null,
  stream text not null,
  rating integer not null check (rating >= 1 and rating <= 5),
  comment text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists idx_student_reviews_status
  on public.student_reviews (status, created_at desc);

-- تفعيل Row Level Security حتى لا يتمكن أي طالب من التعديل المباشر من المتصفح
-- كل العمليات الحساسة تتم عبر السيرفر باستخدام SUPABASE_SERVICE_ROLE_KEY
alter table public.students enable row level security;
alter table public.referrals enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.payment_requests enable row level security;
alter table public.platform_config enable row level security;
alter table public.contest_registrations enable row level security;
alter table public.promo_codes enable row level security;
alter table public.student_reviews enable row level security;

-- منح صلاحيات القراءة والكتابة الكاملة لمفتاح السيرفر السري (service_role)
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all privileges on all tables in schema public to postgres, service_role;
grant all privileges on all sequences in schema public to postgres, service_role;
alter default privileges in schema public grant all on tables to postgres, service_role;
alter default privileges in schema public grant all on sequences to postgres, service_role;
