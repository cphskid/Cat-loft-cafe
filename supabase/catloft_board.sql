-- 暖陽貓閣「今日排行榜」。每位玩家每個台灣日期一列，記下今天打烊過的最好一天營業額。
-- 表本身不開放直接讀寫（看得到別人的 user_id 不好），只能透過下面兩個函式：
--   catloft_board_submit  打烊時送出這一天的營業額，同一天只留最高的那一次
--   catloft_board_today   讀今天前 20 名，加上自己的名次（is_me）
create table if not exists public.catloft_board (
  user_id    uuid not null references auth.users (id) on delete cascade,
  play_date  date not null,
  shop_name  text not null,
  revenue    integer not null check (revenue between 0 and 1000000),
  day        integer not null default 1,
  lv         integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, play_date)
);
create index if not exists catloft_board_rank on public.catloft_board (play_date, revenue desc);

alter table public.catloft_board enable row level security;
revoke all on public.catloft_board from anon, authenticated;

create or replace function public.catloft_board_submit(p_revenue integer, p_day integer, p_lv integer, p_shop text)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_shop text := left(btrim(regexp_replace(coalesce(p_shop, ''), '[<>&"''`\\]', '', 'g')), 12);
        v_today date := (now() at time zone 'Asia/Taipei')::date;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if v_shop = '' then v_shop := '貓咪咖啡廳'; end if;
  insert into public.catloft_board (user_id, play_date, shop_name, revenue, day, lv)
  values (auth.uid(), v_today, v_shop, least(greatest(coalesce(p_revenue, 0), 0), 1000000), greatest(coalesce(p_day, 1), 1), least(greatest(coalesce(p_lv, 1), 1), 99))
  on conflict (user_id, play_date) do update
    set shop_name = excluded.shop_name, day = excluded.day, lv = excluded.lv, updated_at = now(),
        revenue = greatest(catloft_board.revenue, excluded.revenue);
end $$;

create or replace function public.catloft_board_today()
returns table (rank bigint, shop_name text, revenue integer, day integer, lv integer, is_me boolean)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  with r as (
    select row_number() over (order by b.revenue desc, b.updated_at) as rank, b.shop_name, b.revenue, b.day, b.lv,
           coalesce(b.user_id = auth.uid(), false) as is_me
    from public.catloft_board b
    where b.play_date = (now() at time zone 'Asia/Taipei')::date
  )
  select * from r where r.rank <= 100 or r.is_me order by r.rank;
$$;

revoke all on function public.catloft_board_submit(integer, integer, integer, text) from public, anon;
grant execute on function public.catloft_board_submit(integer, integer, integer, text) to authenticated;
revoke all on function public.catloft_board_today() from public;
grant execute on function public.catloft_board_today() to anon, authenticated;

-- 2026-10-31 Chuck：「排行榜不是只有當天有上線的玩家，是所有玩家都會出現」。
-- catloft_board_all：所有玩過至少一天（累計營收 > 0）的玩家，依存檔裡的累計營收 earned 排名，
-- 今天有打烊的話也一起帶出今天最好的營業額（today）。今日排行 catloft_board_today 保留不動。
-- 依賴 catloft_admin.sql 的 catloft_save_json，以及 catloft_friends.sql 的 catloft_players。
create or replace function public.catloft_board_all()
returns table (rank bigint, shop_name text, earned numeric, day integer, lv integer, today integer, is_me boolean, partner text)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  with s as (
    select s.user_id, s.shop_name, s.day, s.updated_at, (public.catloft_save_json(s.code) ->> 'earned')::numeric as earned
    from public.catloft_saves s
  ), r as (
    select row_number() over (order by s.earned desc, s.updated_at) as rank,
           coalesce(nullif(btrim(s.shop_name), ''), '貓咪咖啡廳') as shop_name, s.earned, s.day,
           coalesce((select b.lv from public.catloft_board b where b.user_id = s.user_id order by b.play_date desc limit 1), p.lv, 1) as lv,
           (select b.revenue from public.catloft_board b where b.user_id = s.user_id and b.play_date = (now() at time zone 'Asia/Taipei')::date) as today,
           coalesce(s.user_id = auth.uid(), false) as is_me,
           (select q.shop_name from public.catloft_players q where q.user_id = p.coop_with and q.coop_with = p.user_id) as partner
    from s
    left join public.catloft_players p on p.user_id = s.user_id
    where s.earned > 0
  )
  select * from r where r.rank <= 100 or r.is_me order by r.rank;
$$;

revoke all on function public.catloft_board_all() from public;
grant execute on function public.catloft_board_all() to anon, authenticated;

-- catloft_board_puzzle（2026-12-25）：小遊戲「拼拼圖」永久排名，依存檔裡拼好的總幅數 mg.pzd 排名（拼完一幅以上才上榜），
-- lv = 現在的拼圖關卡（0 起算，mg.pz）。依賴 catloft_admin.sql 的 catloft_save_json。
create or replace function public.catloft_board_puzzle()
returns table (rank bigint, shop_name text, done integer, lv integer, is_me boolean)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  with s as (
    select s.user_id, s.shop_name, s.updated_at, public.catloft_save_json(s.code) -> 'mg' as mg
    from public.catloft_saves s
  ), r as (
    select row_number() over (order by (s.mg ->> 'pzd')::int desc, s.updated_at) as rank,
           coalesce(nullif(btrim(s.shop_name), ''), '貓咪咖啡廳') as shop_name,
           (s.mg ->> 'pzd')::int as done, coalesce((s.mg ->> 'pz')::int, 0) as lv,
           coalesce(s.user_id = auth.uid(), false) as is_me
    from s
    where jsonb_typeof(s.mg -> 'pzd') = 'number' and (s.mg ->> 'pzd')::int > 0
  )
  select * from r where r.rank <= 100 or r.is_me order by r.rank;
$$;

revoke all on function public.catloft_board_puzzle() from public;
grant execute on function public.catloft_board_puzzle() to anon, authenticated;

-- 2026-12-26（女兒的筆記：頭像框、排行顯示共有幾家店、店長等級）：catloft_board_all 多帶
--   xp     店長經驗（存檔 pxp；還沒存過新版的舊存檔就用各店經驗加起來），頁面算成店長 Lv.
--   frame / outfit / sex  畫頭像用：頭像框和店長今天穿的衣服
--   shops  這位玩家有幾家店；total = 上榜的店長人數，tshops = 大家的店加起來一共幾家
-- 回傳欄位變了，所以要先 drop 再建。
drop function if exists public.catloft_board_all();
create function public.catloft_board_all()
returns table (rank bigint, shop_name text, earned numeric, day integer, lv integer, today integer, is_me boolean, partner text,
               xp numeric, frame text, outfit text, sex text, shops integer, total bigint, tshops bigint)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  with j as (
    select s.user_id, s.shop_name, s.day, s.updated_at, public.catloft_save_json(s.code) as g
    from public.catloft_saves s
  ), s as (
    select j.user_id, j.shop_name, j.day, j.updated_at, (j.g ->> 'earned')::numeric as earned,
           case when jsonb_typeof(j.g -> 'pxp') = 'number' then (j.g ->> 'pxp')::numeric
                else coalesce((j.g ->> 'exp')::numeric, 0) + coalesce((select sum((v ->> 'exp')::numeric) from jsonb_each(case when jsonb_typeof(j.g -> 'shops') = 'object' then j.g -> 'shops' else '{}'::jsonb end) as t(k, v) where jsonb_typeof(v -> 'exp') = 'number'), 0) end as xp,
           left(coalesce(j.g ->> 'frame', ''), 20) as frame, left(coalesce(j.g ->> 'outfit', ''), 20) as outfit, left(coalesce(j.g ->> 'mgrSex', ''), 2) as sex,
           greatest(1, case when jsonb_typeof(j.g -> 'owned') = 'array' then jsonb_array_length(j.g -> 'owned') else 1 end) as shops
    from j
  ), r as (
    select row_number() over (order by s.earned desc, s.updated_at) as rank,
           coalesce(nullif(btrim(s.shop_name), ''), '貓咪咖啡廳') as shop_name, s.earned, s.day,
           coalesce((select b.lv from public.catloft_board b where b.user_id = s.user_id order by b.play_date desc limit 1), p.lv, 1) as lv,
           (select b.revenue from public.catloft_board b where b.user_id = s.user_id and b.play_date = (now() at time zone 'Asia/Taipei')::date) as today,
           coalesce(s.user_id = auth.uid(), false) as is_me,
           (select q.shop_name from public.catloft_players q where q.user_id = p.coop_with and q.coop_with = p.user_id) as partner,
           s.xp, s.frame, s.outfit, s.sex, s.shops, count(*) over () as total, sum(s.shops) over () as tshops
    from s
    left join public.catloft_players p on p.user_id = s.user_id
    where s.earned > 0
  )
  select * from r where r.rank <= 100 or r.is_me order by r.rank;
$$;

revoke all on function public.catloft_board_all() from public;
grant execute on function public.catloft_board_all() to anon, authenticated;
