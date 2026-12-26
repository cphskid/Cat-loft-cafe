-- 暖陽貓閣「情人節巧克力屋」：把自己做的愛心巧克力送給好友（web/val.js）。
-- 跟送卡片（catloft_cards.sql）一樣：表不開放直接讀寫，只能透過下面的函式，用 6 碼好友碼認人。
--   只能送給「互相加了好友」的人；每人每天（台灣時間）最多送 3 份，每人每天最多收 10 份。
--   附的話是固定句子的編號（小朋友也在玩，不能自己打字）。
--   收下：catloft_choc_claim 只回這次真的收到的 id，兩台裝置同時開也不會收兩次。

create table if not exists public.catloft_choc_gifts (
  id      bigint generated always as identity primary key,
  from_id uuid not null references auth.users (id) on delete cascade,
  to_id   uuid not null references auth.users (id) on delete cascade,
  kind    text not null default 'heart' check (kind ~ '^[a-z]{1,12}$'),
  msg     smallint not null default 0 check (msg between 0 and 15),
  at      timestamptz not null default now(),
  claimed boolean not null default false
);
create index if not exists catloft_choc_gifts_to on public.catloft_choc_gifts (to_id) where not claimed;
create index if not exists catloft_choc_gifts_from on public.catloft_choc_gifts (from_id, at);
alter table public.catloft_choc_gifts enable row level security;
revoke all on public.catloft_choc_gifts from anon, authenticated;

-- 'ok' | 'not_friend' | 'limit'（今天送滿 3 份）| 'full'（對方今天收滿 10 份）| 'bad'
create or replace function public.catloft_choc_send(p_code text, p_kind text, p_msg integer)
returns text
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare me uuid := auth.uid(); them uuid := public.catloft_uid(p_code);
        today timestamptz := date_trunc('day', now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei';
begin
  if me is null or them is null or them = me or coalesce(p_kind, '') !~ '^[a-z]{1,12}$' then return 'bad'; end if;
  if not public.catloft_are_friends(me, them) then return 'not_friend'; end if;
  if (select count(*) from public.catloft_choc_gifts where from_id = me and at >= today) >= 3 then return 'limit'; end if;
  if (select count(*) from public.catloft_choc_gifts where to_id = them and at >= today) >= 10 then return 'full'; end if;
  insert into public.catloft_choc_gifts (from_id, to_id, kind, msg) values (me, them, p_kind, greatest(0, least(15, coalesce(p_msg, 0))));
  return 'ok';
end $$;

create or replace function public.catloft_choc_inbox()
returns table (id bigint, code text, shop_name text, kind text, msg smallint, at timestamptz)
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select g.id, p.code, p.shop_name, g.kind, g.msg, g.at
  from public.catloft_choc_gifts g join public.catloft_players p on p.user_id = g.from_id
  where g.to_id = auth.uid() and not g.claimed order by g.id limit 30;
$$;

create or replace function public.catloft_choc_claim(p_ids bigint[])
returns bigint[]
language sql security definer set search_path to 'public', 'pg_temp'
as $$
  with t as (update public.catloft_choc_gifts set claimed = true
             where to_id = auth.uid() and not claimed and id = any (coalesce(p_ids, '{}')) returning id)
  select coalesce(array_agg(id), '{}') from t;
$$;

create or replace function public.catloft_choc_sent_today()
returns integer
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select count(*)::int from public.catloft_choc_gifts
  where from_id = auth.uid() and at >= date_trunc('day', now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei';
$$;

revoke all on function public.catloft_choc_send(text, text, integer), public.catloft_choc_inbox(), public.catloft_choc_claim(bigint[]), public.catloft_choc_sent_today() from public, anon;
grant execute on function public.catloft_choc_send(text, text, integer), public.catloft_choc_inbox(), public.catloft_choc_claim(bigint[]), public.catloft_choc_sent_today() to authenticated;
