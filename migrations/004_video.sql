create table if not exists video_peers (
  peer_id text primary key,
  class_code text not null,
  name text not null,
  role text not null,
  seen_at timestamptz not null default now()
);
create index if not exists video_peers_class on video_peers(class_code);

create table if not exists video_signals (
  id bigserial primary key,
  class_code text not null,
  from_id text not null,
  to_id text not null,
  kind text not null,
  payload text not null,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);
create index if not exists video_signals_to on video_signals(to_id) where delivered_at is null;
