-- 暖陽貓閣「每週佈置比賽」（2026-12-26 Chuck 選了「佈置比賽：跟真的玩家比，用按讚決定名次，沒有電腦」）。
-- 手機「排行榜 → 佈置按讚」裡多一個「🏆 本週比賽」：
--   每週一個主題（主題只是建議，遊戲端依週次輪流），玩家免費報名，選一家自己的店參賽（之後可以換）。
--   大家去參觀參賽的店，每人每週有 3 票，一家店最多投 1 票，可以收回改投；自己的店不能投；要有存檔才能投。
--   票數跟「佈置按讚」的讚分開算：讚永遠累積，比賽票每週歸 0（也不會加到「本週」分級積分裡，避免重複算）。
-- 每週一 00:00（台灣時間）結算上一週，跟每週排行同一個時間，但是分開的表、分開的結算卡：
--   依票數排名（同票同名次），第 1 名 ¥3,000、第 2 名 ¥2,000、第 3 名 ¥1,000、第 4–10 名 ¥500（要至少 1 票）；
--   有報名的人都有參加獎 ¥100。
-- 不用排程：第一個在新的一週打開比賽的人會順便把還沒結算的週算完（catloft_contest_settle_due）。
--
-- 依賴 catloft_saves、catloft_admin.sql 的 catloft_save_json、catloft_decor_likes.sql 的 catloft_pid、catloft_clean、
-- catloft_week.sql 的 catloft_week_of。參觀別人的店沿用 catloft_visit。
--   catloft_contest_state()              本週：我報名沒、剩幾票、參賽的店（票數、我投了沒），加上週前 3 名
--   catloft_contest_enter(p_shop)        報名（或換參賽的店）
--   catloft_contest_vote(p_pid, p_on)    投票 / 收回，回傳那家店現在的票數
--   catloft_contest_news()               還沒看過的比賽結果
--   catloft_contest_claim(p_week)        收下比賽獎金（回傳獎金；已經收過回 0）

create table if not exists public.catloft_contest_entry (
  user_id    uuid not null references auth.users (id) on delete cascade,
  week_start date not null,
  shop       smallint not null default 1 check (shop between 1 and 20),
  at         timestamptz not null default now(),
  primary key (user_id, week_start)
);
create index if not exists catloft_contest_entry_week on public.catloft_contest_entry (week_start);

create table if not exists public.catloft_contest_vote (
  voter      uuid not null references auth.users (id) on delete cascade,
  owner      uuid not null references auth.users (id) on delete cascade,
  week_start date not null,
  at         timestamptz not null default now(),
  primary key (voter, owner, week_start),
  check (voter <> owner)
);
create index if not exists catloft_contest_vote_owner on public.catloft_contest_vote (week_start, owner);

create table if not exists public.catloft_contest_done (
  week_start date primary key,
  settled_at timestamptz not null default now()
);

create table if not exists public.catloft_contest_result (
  user_id    uuid not null references auth.users (id) on delete cascade,
  week_start date not null,
  rank       integer not null,
  votes      integer not null,
  entries    integer not null,  -- 那一週一共幾家店參賽
  reward     integer not null default 0,
  seen       boolean not null default false,
  primary key (user_id, week_start)
);

alter table public.catloft_contest_entry enable row level security;
alter table public.catloft_contest_vote enable row level security;
alter table public.catloft_contest_done enable row level security;
alter table public.catloft_contest_result enable row level security;
revoke all on public.catloft_contest_entry, public.catloft_contest_vote, public.catloft_contest_done, public.catloft_contest_result from anon, authenticated;

create or replace function public.catloft_contest_reward(p_rank integer, p_votes integer) returns integer
language sql immutable set search_path to 'public', 'pg_temp'
as $$
  select 100 + case when coalesce(p_votes, 0) < 1 then 0
                    when p_rank = 1 then 3000 when p_rank = 2 then 2000 when p_rank = 3 then 1000
                    when p_rank <= 10 then 500 else 0 end
$$;

-- 某一週參賽的店和票數，名次（同票同名次）
create or replace function public.catloft_contest_ranks(p_week date)
returns table (user_id uuid, shop integer, votes integer, rank bigint)
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select e.user_id, e.shop::int, coalesce(v.n, 0)::int, rank() over (order by coalesce(v.n, 0) desc)
  from public.catloft_contest_entry e
  left join (select owner, count(*) as n from public.catloft_contest_vote where week_start = p_week group by owner) v on v.owner = e.user_id
  where e.week_start = p_week
$$;

create or replace function public.catloft_contest_settle(p_week date) returns void
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare v_n integer;
begin
  select count(*) into v_n from public.catloft_contest_entry where week_start = p_week;
  insert into public.catloft_contest_result (user_id, week_start, rank, votes, entries, reward)
  select r.user_id, p_week, r.rank::int, r.votes, v_n, public.catloft_contest_reward(r.rank::int, r.votes)
  from public.catloft_contest_ranks(p_week) r
  on conflict (user_id, week_start) do nothing;
  insert into public.catloft_contest_done (week_start) values (p_week) on conflict do nothing;
end $$;

create or replace function public.catloft_contest_settle_due() returns void
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare v_cur date := public.catloft_week_of(now());
        v_w date;
begin
  if exists (select 1 from public.catloft_contest_done where week_start = v_cur - 7) then return; end if;
  perform pg_advisory_xact_lock(hashtext('catloft_contest_settle'));
  select max(week_start) + 7 into v_w from public.catloft_contest_done;
  if v_w is null then select min(week_start) into v_w from public.catloft_contest_entry; end if;
  while v_w is not null and v_w < v_cur loop
    perform public.catloft_contest_settle(v_w);
    v_w := v_w + 7;
  end loop;
end $$;

-- 本週比賽的全部資料（一次拿回來，畫面比較好做）
create or replace function public.catloft_contest_state()
returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare me uuid := auth.uid(); v_week date; v_used integer := 0;
begin
  perform public.catloft_contest_settle_due();
  v_week := public.catloft_week_of(now());
  if me is not null then select count(*) into v_used from public.catloft_contest_vote where voter = me and week_start = v_week; end if;
  return jsonb_build_object(
    'week', v_week,
    'week_end', v_week + 7,
    'votes_left', greatest(0, 3 - v_used),
    'has_save', me is not null and exists (select 1 from public.catloft_saves where user_id = me),
    'my_shop', (select e.shop from public.catloft_contest_entry e where e.user_id = me and e.week_start = v_week),
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
               'rank', r.rank, 'pid', public.catloft_pid(r.user_id), 'shop', r.shop, 'votes', r.votes,
               'name', coalesce(nullif(btrim(s.shop_name), ''), '貓咪咖啡廳'),
               'mgr', public.catloft_clean(public.catloft_save_json(s.code) ->> 'mgrName', 6),
               'voted', exists (select 1 from public.catloft_contest_vote v where v.voter = me and v.owner = r.user_id and v.week_start = v_week),
               'me', coalesce(r.user_id = me, false))
             order by r.rank, e.at)
      from public.catloft_contest_ranks(v_week) r
      join public.catloft_contest_entry e on e.user_id = r.user_id and e.week_start = v_week
      left join public.catloft_saves s on s.user_id = r.user_id
    ), '[]'::jsonb),
    'last', coalesce((
      select jsonb_agg(jsonb_build_object('rank', x.rank, 'pid', public.catloft_pid(x.user_id), 'votes', x.votes,
               'name', coalesce(nullif(btrim(s.shop_name), ''), '貓咪咖啡廳'), 'me', coalesce(x.user_id = me, false)) order by x.rank)
      from public.catloft_contest_result x left join public.catloft_saves s on s.user_id = x.user_id
      where x.week_start = v_week - 7 and x.rank <= 3 and x.votes > 0
    ), '[]'::jsonb));
end $$;

create or replace function public.catloft_contest_enter(p_shop integer) returns void
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from public.catloft_saves where user_id = me) then raise exception 'no save'; end if;
  insert into public.catloft_contest_entry (user_id, week_start, shop)
  values (me, public.catloft_week_of(now()), least(greatest(coalesce(p_shop, 1), 1), 20))
  on conflict (user_id, week_start) do update set shop = excluded.shop;
end $$;

create or replace function public.catloft_contest_vote(p_pid text, p_on boolean) returns integer
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare me uuid := auth.uid(); v_owner uuid; v_week date := public.catloft_week_of(now());
begin
  if me is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from public.catloft_saves where user_id = me) then raise exception 'no save'; end if;
  select e.user_id into v_owner from public.catloft_contest_entry e
  where e.week_start = v_week and public.catloft_pid(e.user_id) = btrim(coalesce(p_pid, '')) limit 1;
  if v_owner is null then raise exception 'not entered'; end if;
  if v_owner = me then raise exception 'own shop'; end if;
  if p_on then
    perform pg_advisory_xact_lock(hashtext('catloft_contest_vote:' || me::text));
    if not exists (select 1 from public.catloft_contest_vote where voter = me and owner = v_owner and week_start = v_week)
       and (select count(*) from public.catloft_contest_vote where voter = me and week_start = v_week) >= 3 then
      raise exception 'no votes left';
    end if;
    insert into public.catloft_contest_vote (voter, owner, week_start) values (me, v_owner, v_week) on conflict do nothing;
  else
    delete from public.catloft_contest_vote where voter = me and owner = v_owner and week_start = v_week;
  end if;
  return (select count(*) from public.catloft_contest_vote where owner = v_owner and week_start = v_week);
end $$;

create or replace function public.catloft_contest_news()
returns table (week_start date, rank integer, votes integer, entries integer, reward integer)
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
begin
  if auth.uid() is null then return; end if;
  perform public.catloft_contest_settle_due();
  return query select x.week_start, x.rank, x.votes, x.entries, x.reward
    from public.catloft_contest_result x where x.user_id = auth.uid() and not x.seen order by x.week_start;
end $$;

create or replace function public.catloft_contest_claim(p_week date) returns integer
language sql security definer set search_path to 'public', 'pg_temp'
as $$
  update public.catloft_contest_result set seen = true
  where user_id = auth.uid() and week_start = p_week and not seen
  returning reward
$$;

revoke all on function public.catloft_contest_reward(integer, integer), public.catloft_contest_ranks(date),
  public.catloft_contest_settle(date), public.catloft_contest_settle_due() from public, anon, authenticated;
revoke all on function public.catloft_contest_enter(integer), public.catloft_contest_vote(text, boolean),
  public.catloft_contest_news(), public.catloft_contest_claim(date) from public, anon;
grant execute on function public.catloft_contest_enter(integer), public.catloft_contest_vote(text, boolean),
  public.catloft_contest_news(), public.catloft_contest_claim(date) to authenticated;
revoke all on function public.catloft_contest_state() from public;
grant execute on function public.catloft_contest_state() to anon, authenticated;
