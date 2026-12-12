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
  referral_code text unique,
  referred_by text,
  successful_referrals integer not null default 0,
  vip_expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_students_phone on public.students (phone);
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

-- تفعيل Row Level Security حتى لا يتمكن أي طالب من التعديل المباشر من المتصفح
-- كل العمليات الحساسة تتم عبر السيرفر باستخدام SUPABASE_SERVICE_ROLE_KEY
alter table public.students enable row level security;
alter table public.referrals enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.payment_requests enable row level security;
alter table public.platform_config enable row level security;

-- منح صلاحيات القراءة والكتابة الكاملة لمفتاح السيرفر السري (service_role)
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all privileges on all tables in schema public to postgres, service_role;
grant all privileges on all sequences in schema public to postgres, service_role;
alter default privileges in schema public grant all on tables to postgres, service_role;
alter default privileges in schema public grant all on sequences to postgres, service_role;
