-- 暖陽貓閣「每週排行・分級」（2026-12-26，女兒手寫筆記「排行」：分成鑽石、黃金…等級，每週前幾名升級，
-- 一星期結算一次，結束後排行積分歸 0；讚數會累積；手機排行不比等級，比本週積分）。
--
-- 五個等級：0 銅貓 → 1 銀貓 → 2 金貓 → 3 白金貓 → 4 鑽石貓，大家從銅貓開始。
-- 本週積分（跟店鋪等級無關，新手老手一樣公平），每營業完一天打烊時送一次：
--   營業完一天 +20、每完成 1 個每日任務 +10、每則 5★ 評價 +2（一天最多 +30）→ 一個遊戲天最多 80 分
--   同一個真實日期（台灣時間）最多算 240 分
--   本週別人給你的店按讚（catloft_likes），每個 +5
-- 每週一 00:00（台灣時間）結算上一週：同等級裡依積分排名（同分同名次），前 5 名升一級；
-- 整週 0 分的人掉一級（銅貓不會再掉）。第 1 名、第 2–3 名、第 4–10 名有現金獎勵，級越高越多。
-- 不用排程：第一個在新的一週打開排行榜的人會順便把還沒結算的週算完（catloft_week_settle_due）。
--
-- 依賴 catloft_saves（店名）、catloft_decor_likes.sql 的 catloft_likes、catloft_pid。
--   catloft_week_submit(p_day, p_pts)  打烊時送出這一天的積分（同一個遊戲天重送只留最高）
--   catloft_week_board(p_tier)         本週排行：某一級（null = 自己這一級）前 100 名 + 自己
--   catloft_week_news()                還沒看過的結算結果（升級、獎金）
--   catloft_week_claim(p_week)         收下結算獎金（回傳獎金；已經收過回 0）

create table if not exists public.catloft_week_pts (
  user_id   uuid not null references auth.users (id) on delete cascade,
  play_date date not null,
  gday      integer not null,
  pts       integer not null check (pts between 0 and 80),
  at        timestamptz not null default now(),
  primary key (user_id, play_date, gday)
);
create index if not exists catloft_week_pts_date on public.catloft_week_pts (play_date);

create table if not exists public.catloft_tier (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  tier       smallint not null default 0 check (tier between 0 and 4),
  updated_at timestamptz not null default now()
);

create table if not exists public.catloft_week_done (
  week_start date primary key,
  settled_at timestamptz not null default now()
);

create table if not exists public.catloft_week_result (
  user_id    uuid not null references auth.users (id) on delete cascade,
  week_start date not null,
  tier       smallint not null,  -- 這一週所在的等級
  new_tier   smallint not null,  -- 結算後的等級
  rank       integer,            -- 同等級裡的名次（0 分的人是 null）
  points     integer not null,
  reward     integer not null default 0,
  seen       boolean not null default false,
  primary key (user_id, week_start)
);

alter table public.catloft_week_pts enable row level security;
alter table public.catloft_tier enable row level security;
alter table public.catloft_week_done enable row level security;
alter table public.catloft_week_result enable row level security;
revoke all on public.catloft_week_pts, public.catloft_tier, public.catloft_week_done, public.catloft_week_result from anon, authenticated;

-- 這一週的星期一（台灣時間）
create or replace function public.catloft_week_of(p_at timestamptz) returns date
language sql immutable set search_path to 'public', 'pg_temp'
as $$ select date_trunc('week', p_at at time zone 'Asia/Taipei')::date $$;

-- 某一週每個人的積分：每個真實日期最多 240 分，加上本週收到的讚 × 5
create or replace function public.catloft_week_points(p_week date)
returns table (user_id uuid, pts integer)
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  with d as (
    select w.user_id, least(sum(w.pts), 240)::int as p
    from public.catloft_week_pts w
    where w.play_date >= p_week and w.play_date < p_week + 7
    group by w.user_id, w.play_date
  ), l as (
    select k.owner as user_id, count(*)::int * 5 as p
    from public.catloft_likes k
    where (k.at at time zone 'Asia/Taipei')::date >= p_week and (k.at at time zone 'Asia/Taipei')::date < p_week + 7
    group by k.owner
  ), a as (select * from d union all select * from l)
  select a.user_id, sum(a.p)::int from a group by a.user_id having sum(a.p) > 0
$$;

-- 結算獎金：[等級][名次區間]，名次 1、2–3、4–10
create or replace function public.catloft_week_reward(p_tier integer, p_rank integer) returns integer
language sql immutable set search_path to 'public', 'pg_temp'
as $$
  select case when p_rank is null then 0
              when p_rank = 1 then (array[500, 1000, 2000, 3500, 5000])[p_tier + 1]
              when p_rank <= 3 then (array[300, 600, 1200, 2000, 3000])[p_tier + 1]
              when p_rank <= 10 then (array[100, 200, 400, 700, 1000])[p_tier + 1]
              else 0 end
$$;

-- 結算一週（只給 catloft_week_settle_due 呼叫，要照週的順序算，因為等級會一週一週往下帶）
create or replace function public.catloft_week_settle(p_week date) returns void
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
begin
  insert into public.catloft_week_result (user_id, week_start, tier, new_tier, rank, points, reward)
  select r.user_id, p_week, r.tier,
         case when r.rk <= 5 and r.tier < 4 then r.tier + 1 else r.tier end,
         r.rk, r.pts, public.catloft_week_reward(r.tier, r.rk::int)
  from (
    select p.user_id, p.pts, coalesce(t.tier, 0) as tier,
           rank() over (partition by coalesce(t.tier, 0) order by p.pts desc) as rk
    from public.catloft_week_points(p_week) p
    left join public.catloft_tier t on t.user_id = p.user_id
  ) r
  on conflict (user_id, week_start) do nothing;
  -- 整週沒玩（0 分）又不是銅貓：掉一級
  insert into public.catloft_week_result (user_id, week_start, tier, new_tier, rank, points, reward)
  select t.user_id, p_week, t.tier, t.tier - 1, null, 0, 0
  from public.catloft_tier t
  where t.tier > 0 and not exists (select 1 from public.catloft_week_result x where x.user_id = t.user_id and x.week_start = p_week)
  on conflict (user_id, week_start) do nothing;
  insert into public.catloft_tier (user_id, tier, updated_at)
  select x.user_id, x.new_tier, now() from public.catloft_week_result x where x.week_start = p_week and x.new_tier <> x.tier
  on conflict (user_id) do update set tier = excluded.tier, updated_at = now();
  insert into public.catloft_week_done (week_start) values (p_week) on conflict do nothing;
end $$;

-- 把還沒結算、已經結束的週依序算完。同一時間只有一個人在算（advisory lock）。
create or replace function public.catloft_week_settle_due() returns void
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare v_cur date := public.catloft_week_of(now());
        v_w date;
begin
  if exists (select 1 from public.catloft_week_done where week_start = v_cur - 7) then return; end if; -- 上一週已經算過（最常見）
  perform pg_advisory_xact_lock(hashtext('catloft_week_settle'));
  select max(week_start) + 7 into v_w from public.catloft_week_done;
  if v_w is null then select public.catloft_week_of(min(play_date)::timestamp at time zone 'Asia/Taipei') into v_w from public.catloft_week_pts; end if;
  while v_w is not null and v_w < v_cur loop
    perform public.catloft_week_settle(v_w);
    v_w := v_w + 7;
  end loop;
end $$;

create or replace function public.catloft_week_submit(p_day integer, p_pts integer) returns void
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.catloft_week_pts (user_id, play_date, gday, pts)
  values (auth.uid(), (now() at time zone 'Asia/Taipei')::date, greatest(coalesce(p_day, 1), 1), least(greatest(coalesce(p_pts, 0), 0), 80))
  on conflict (user_id, play_date, gday) do update set pts = greatest(catloft_week_pts.pts, excluded.pts), at = now();
end $$;

-- 本週排行：p_tier = null 看自己這一級。只列本週有積分的店（前 100 名 + 自己；自己 0 分也帶一列，rank = null）
drop function if exists public.catloft_week_board(integer);
create or replace function public.catloft_week_board(p_tier integer default null)
returns table (rank bigint, shop_name text, pts integer, tier integer, my_tier integer, is_me boolean, week_end date)
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare v_my integer; v_tier integer; v_week date;
begin
  perform public.catloft_week_settle_due();
  v_week := public.catloft_week_of(now());
  select coalesce((select t.tier from public.catloft_tier t where t.user_id = auth.uid()), 0) into v_my;
  v_tier := least(greatest(coalesce(p_tier, v_my), 0), 4);
  return query
  with p as (
    select p.user_id, p.pts from public.catloft_week_points(v_week) p
    left join public.catloft_tier t on t.user_id = p.user_id
    where coalesce(t.tier, 0) = v_tier
  ), r as (
    select rank() over (order by p.pts desc) as rank, p.user_id, p.pts from p
  ), me as (
    select null::bigint as rank, auth.uid() as user_id, 0 as pts
    where auth.uid() is not null and v_my = v_tier and not exists (select 1 from r where r.user_id = auth.uid())
  ), a as (select * from r union all select * from me)
  select a.rank, coalesce(nullif(btrim(s.shop_name), ''), '貓咪咖啡廳'), a.pts, v_tier, v_my,
         coalesce(a.user_id = auth.uid(), false), v_week + 7
  from a left join public.catloft_saves s on s.user_id = a.user_id
  where a.rank <= 100 or a.user_id = auth.uid()
  order by a.rank nulls last;
end $$;

create or replace function public.catloft_week_news()
returns table (week_start date, tier integer, new_tier integer, rank integer, points integer, reward integer)
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
begin
  if auth.uid() is null then return; end if;
  perform public.catloft_week_settle_due();
  return query select x.week_start, x.tier::int, x.new_tier::int, x.rank, x.points, x.reward
    from public.catloft_week_result x where x.user_id = auth.uid() and not x.seen order by x.week_start;
end $$;

create or replace function public.catloft_week_claim(p_week date) returns integer
language sql security definer set search_path to 'public', 'pg_temp'
as $$
  update public.catloft_week_result set seen = true
  where user_id = auth.uid() and week_start = p_week and not seen
  returning reward
$$;

revoke all on function public.catloft_week_of(timestamptz), public.catloft_week_points(date), public.catloft_week_reward(integer, integer),
  public.catloft_week_settle(date), public.catloft_week_settle_due() from public, anon, authenticated;
revoke all on function public.catloft_week_submit(integer, integer), public.catloft_week_news(), public.catloft_week_claim(date) from public, anon;
grant execute on function public.catloft_week_submit(integer, integer), public.catloft_week_news(), public.catloft_week_claim(date) to authenticated;
revoke all on function public.catloft_week_board(integer) from public;
grant execute on function public.catloft_week_board(integer) to anon, authenticated;
