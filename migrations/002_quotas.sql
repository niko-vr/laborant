create table if not exists quotas (
  bucket text primary key,
  window_start timestamptz not null default now(),
  n int not null default 0
);
create index if not exists quotas_window on quotas(window_start);

drop table if exists ai_calls;

alter table classes add column if not exists teacher_viewer text not null default '';
alter table students add column if not exists viewer text not null default '';
create unique index if not exists students_seat on students(class_code, viewer, name);
