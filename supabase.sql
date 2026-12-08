-- 我们的距离 · 云同步用的表
-- 在 Supabase 控制台 → SQL Editor 里整段粘进去执行一次就好。

create table if not exists public.rooms (
  id         text primary key,          -- 由暗号哈希出来的房间号
  payload    text not null,             -- 加密后的内容，服务器解不开
  updated_at timestamptz not null default now()
);

alter table public.rooms enable row level security;

-- 不用登录，所以读写对 anon 放开。
-- 但 id 只有知道暗号的人算得出来，payload 也只有暗号解得开，
-- 所以别人即使拿到 anon key 也读不到你们写的东西。
drop policy if exists rooms_select on public.rooms;
drop policy if exists rooms_insert on public.rooms;
drop policy if exists rooms_update on public.rooms;

create policy rooms_select on public.rooms for select using (true);
create policy rooms_insert on public.rooms for insert with check (true);
create policy rooms_update on public.rooms for update using (true) with check (true);
