-- 2026-12-25 Chuck：「新增一個排行榜可以幫別人按讚，然後可以看別人的房子跟佈置」。
-- 手機「排行榜」多一個「佈置按讚」分頁：所有玩家的店依收到的讚排名，點「去參觀」可以進去看那家店的佈置（只能看），看完按 ❤️。
-- 每個人對每家店只能按一個讚，可以收回；自己的店不能按。
-- 不讓別人看到 user_id：排行榜和參觀都用 catloft_pid（user_id 算出來的 12 碼）認店。
-- 參觀拿到的存檔會先拿掉跟佈置無關、比較私人的欄位（錢、信件、IG、日記、相簿、紀錄……），遊戲再照一般讀檔的規則檢查一遍。
-- 依賴 catloft_admin.sql 的 catloft_save_json、catloft_board.sql 的 catloft_board、catloft_friends.sql 的 catloft_players。

create table if not exists public.catloft_likes (
  liker uuid not null references auth.users (id) on delete cascade,
  owner uuid not null references auth.users (id) on delete cascade,
  at    timestamptz not null default now(),
  primary key (liker, owner),
  check (liker <> owner)
);
create index if not exists catloft_likes_owner on public.catloft_likes (owner);
alter table public.catloft_likes enable row level security;
revoke all on public.catloft_likes from anon, authenticated;

create or replace function public.catloft_pid(p_uid uuid) returns text
language sql immutable set search_path to 'public', 'pg_temp'
as $$ select substr(md5('catloft-visit:' || p_uid::text), 1, 12) $$;
revoke all on function public.catloft_pid(uuid) from public, anon, authenticated;

-- 佈置按讚排行榜：玩過至少一天的店，讚多的在前面（一樣多的話累計營收高的在前），前 300 名 + 自己
drop function if exists public.catloft_decor_board();
create or replace function public.catloft_decor_board()
returns table (rank bigint, pid text, shop_name text, mgr text, likes integer, liked boolean, day integer, lv integer, shops integer, is_me boolean)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  with s as (
    select s.user_id, s.shop_name, s.day, s.updated_at, x.j, (x.j ->> 'earned')::numeric as earned
    from public.catloft_saves s
    cross join lateral (select public.catloft_save_json(s.code) as j) x
  ), r as (
    select row_number() over (order by coalesce(l.n, 0) desc, s.earned desc, s.updated_at) as rank,
           public.catloft_pid(s.user_id) as pid,
           coalesce(nullif(btrim(s.shop_name), ''), '貓咪咖啡廳') as shop_name,
           public.catloft_clean(s.j ->> 'mgrName', 6) as mgr,
           coalesce(l.n, 0)::integer as likes,
           exists (select 1 from public.catloft_likes k where k.owner = s.user_id and k.liker = auth.uid()) as liked,
           s.day,
           coalesce((select b.lv from public.catloft_board b where b.user_id = s.user_id order by b.play_date desc limit 1), p.lv, 1) as lv,
           case when jsonb_typeof(s.j -> 'owned') = 'array' then jsonb_array_length(s.j -> 'owned') else 1 end as shops,
           coalesce(s.user_id = auth.uid(), false) as is_me
    from s
    left join public.catloft_players p on p.user_id = s.user_id
    left join (select owner, count(*) as n from public.catloft_likes group by owner) l on l.owner = s.user_id
    where s.earned > 0
  )
  select * from r where r.rank <= 300 or r.is_me order by r.rank;
$$;
revoke all on function public.catloft_decor_board() from public;
grant execute on function public.catloft_decor_board() to anon, authenticated;

-- 參觀一家店：回傳拿掉私人欄位的存檔、讚數、我按過沒有
create or replace function public.catloft_visit(p_pid text)
returns jsonb
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select jsonb_build_object(
           'save', public.catloft_save_json(s.code)
                   - array['cash', 'debt', 'letters', 'ig', 'ref', 'inv', 'bank', 'bpaid', 'diary', 'album', 'sign', 'streak', 'play',
                           'stats', 'reviews', 'revTotal', 'collab', 'mtype', 'hm', 'badges', 'ev', 'made'],
           'likes', (select count(*) from public.catloft_likes k where k.owner = s.user_id),
           'liked', exists (select 1 from public.catloft_likes k where k.owner = s.user_id and k.liker = auth.uid()),
           'me', coalesce(s.user_id = auth.uid(), false))
  from public.catloft_saves s
  where public.catloft_pid(s.user_id) = btrim(coalesce(p_pid, ''))
  limit 1;
$$;
revoke all on function public.catloft_visit(text) from public;
grant execute on function public.catloft_visit(text) to anon, authenticated;

-- 按讚（p_on = true）或收回（false），回傳那家店現在的讚數
create or replace function public.catloft_like(p_pid text, p_on boolean)
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare me uuid := auth.uid(); v_owner uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  select s.user_id into v_owner from public.catloft_saves s where public.catloft_pid(s.user_id) = btrim(coalesce(p_pid, '')) limit 1;
  if v_owner is null then raise exception 'no such shop'; end if;
  if v_owner = me then raise exception 'own shop'; end if;
  if not exists (select 1 from public.catloft_saves where user_id = me) then raise exception 'no save'; end if; -- play a day first
  if p_on then insert into public.catloft_likes (liker, owner) values (me, v_owner) on conflict do nothing;
  else delete from public.catloft_likes where liker = me and owner = v_owner; end if;
  return (select count(*) from public.catloft_likes where owner = v_owner);
end $$;
revoke all on function public.catloft_like(text, boolean) from public, anon;
grant execute on function public.catloft_like(text, boolean) to authenticated;
