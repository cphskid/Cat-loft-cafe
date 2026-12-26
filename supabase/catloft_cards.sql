-- 暖陽貓閣「貓咪卡冊」：把重複的卡送給好友、讓好友看到我想要哪張卡。
-- 跟好友系統一樣，表都不開放直接讀寫，只能透過下面的函式，用 6 碼好友碼認人（supabase/catloft_friends.sql）。
--   送卡：只能送給「互相加了好友」的人；每人每天（台灣時間）最多送 3 張，每人每天最多收 3 張。
--   收卡：catloft_card_claim 只回這次真的收到的 id，兩台裝置同時開也不會收兩次。
--   想要的卡：每人最多 5 張，好友看得到。
--   卡片 id 只存小寫英數字和底線；哪些卡能送（不能送傳說卡、只能送重複的）由遊戲判斷。

create table if not exists public.catloft_card_gifts (
  id      bigint generated always as identity primary key,
  from_id uuid not null references auth.users (id) on delete cascade,
  to_id   uuid not null references auth.users (id) on delete cascade,
  card    text not null check (card ~ '^[a-z0-9_]{1,24}$'),
  msg     smallint not null default 0 check (msg between 0 and 15), -- a preset line, not typed text (kids play too)
  at      timestamptz not null default now(),
  claimed boolean not null default false
);
create index if not exists catloft_card_gifts_to on public.catloft_card_gifts (to_id) where not claimed;
create index if not exists catloft_card_gifts_from on public.catloft_card_gifts (from_id, at);
create table if not exists public.catloft_card_wants (
  user_id uuid primary key references auth.users (id) on delete cascade,
  cards   text[] not null default '{}',
  at      timestamptz not null default now()
);
alter table public.catloft_card_gifts enable row level security;
alter table public.catloft_card_wants enable row level security;
revoke all on public.catloft_card_gifts, public.catloft_card_wants from anon, authenticated;

-- send one card to a friend: 'ok' | 'not_friend' | 'limit' (I already sent 3 today) | 'full' (they got 3 today) | 'bad'
create or replace function public.catloft_card_send(p_code text, p_card text, p_msg integer)
returns text
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare me uuid := auth.uid(); them uuid := public.catloft_uid(p_code);
        today timestamptz := date_trunc('day', now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei';
begin
  if me is null or them is null or them = me or coalesce(p_card, '') !~ '^[a-z0-9_]{1,24}$' then return 'bad'; end if;
  if not public.catloft_are_friends(me, them) then return 'not_friend'; end if;
  if (select count(*) from public.catloft_card_gifts where from_id = me and at >= today) >= 3 then return 'limit'; end if;
  if (select count(*) from public.catloft_card_gifts where to_id = them and at >= today) >= 3 then return 'full'; end if;
  insert into public.catloft_card_gifts (from_id, to_id, card, msg) values (me, them, p_card, greatest(0, least(15, coalesce(p_msg, 0))));
  return 'ok';
end $$;

-- cards friends sent me that I haven't taken yet
create or replace function public.catloft_card_inbox()
returns table (id bigint, code text, shop_name text, card text, msg smallint, at timestamptz)
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select g.id, p.code, p.shop_name, g.card, g.msg, g.at
  from public.catloft_card_gifts g join public.catloft_players p on p.user_id = g.from_id
  where g.to_id = auth.uid() and not g.claimed order by g.id limit 30;
$$;

-- take cards out of the inbox; returns only the ids this call took
create or replace function public.catloft_card_claim(p_ids bigint[])
returns bigint[]
language sql security definer set search_path to 'public', 'pg_temp'
as $$
  with t as (update public.catloft_card_gifts set claimed = true
             where to_id = auth.uid() and not claimed and id = any (coalesce(p_ids, '{}')) returning id)
  select coalesce(array_agg(id), '{}') from t;
$$;

-- how many cards I've sent today (so the game can say 「今天還能送 2 張」)
create or replace function public.catloft_card_sent_today()
returns integer
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select count(*)::int from public.catloft_card_gifts
  where from_id = auth.uid() and at >= date_trunc('day', now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei';
$$;

-- the cards I'm looking for (at most 5)
create or replace function public.catloft_card_want(p_cards text[])
returns void
language sql security definer set search_path to 'public', 'pg_temp'
as $$
  insert into public.catloft_card_wants (user_id, cards, at)
  select auth.uid(), coalesce((select array_agg(c) from (select distinct c from unnest(coalesce(p_cards, '{}')) c where c ~ '^[a-z0-9_]{1,24}$' limit 5) x), '{}'), now()
  where auth.uid() is not null
  on conflict (user_id) do update set cards = excluded.cards, at = now();
$$;

-- what my friends are looking for
create or replace function public.catloft_card_wants()
returns table (code text, shop_name text, cards text[])
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select p.code, p.shop_name, w.cards
  from public.catloft_card_wants w join public.catloft_players p on p.user_id = w.user_id
  where w.user_id <> auth.uid() and cardinality(w.cards) > 0 and public.catloft_are_friends(auth.uid(), w.user_id)
  order by w.at desc limit 50;
$$;

revoke all on function public.catloft_card_send(text, text, integer), public.catloft_card_inbox(), public.catloft_card_claim(bigint[]),
  public.catloft_card_sent_today(), public.catloft_card_want(text[]), public.catloft_card_wants() from public, anon;
grant execute on function public.catloft_card_send(text, text, integer), public.catloft_card_inbox(), public.catloft_card_claim(bigint[]),
  public.catloft_card_sent_today(), public.catloft_card_want(text[]), public.catloft_card_wants() to authenticated;
