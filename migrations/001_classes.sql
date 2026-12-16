create table if not exists classes (
  code text primary key,
  teacher_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists students (
  id text primary key,
  class_code text not null references classes(code) on delete cascade,
  name text not null,
  token_hash text not null,
  joined_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  snapshot jsonb
);
create index if not exists students_class on students(class_code);

create table if not exists hints (
  id bigserial primary key,
  student_id text not null references students(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);
create index if not exists hints_pending on hints(student_id) where delivered_at is null;

create table if not exists ai_calls (
  id bigserial primary key,
  who text not null,
  at timestamptz not null default now()
);
create index if not exists ai_calls_at on ai_calls(at);
