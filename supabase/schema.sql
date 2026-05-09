create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc'::text, now());
  return new;
end;
$$;

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  author text,
  parsed_text text not null,
  parsed_text_char_count integer not null default 0,
  source_type text not null default 'upload',
  cover_tone text,
  premise text,
  excerpt text,
  insight text,
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create table if not exists public.insight_cards (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  summary text not null,
  user_quote text,
  round_number integer not null,
  created_at timestamptz not null default timezone('utc'::text, now()),
  unique (book_id, round_number)
);

create index if not exists idx_books_user_id_updated_at
  on public.books(user_id, updated_at desc);

create index if not exists idx_chat_messages_book_id_created_at
  on public.chat_messages(book_id, created_at asc);

create index if not exists idx_chat_messages_user_id_created_at
  on public.chat_messages(user_id, created_at asc);

create index if not exists idx_insight_cards_book_id_created_at
  on public.insight_cards(book_id, created_at desc);

drop trigger if exists books_set_updated_at on public.books;
create trigger books_set_updated_at
before update on public.books
for each row
execute function public.set_updated_at();

alter table public.books enable row level security;
alter table public.chat_messages enable row level security;
alter table public.insight_cards enable row level security;

drop policy if exists "books_select_own" on public.books;
create policy "books_select_own"
on public.books
for select
using (auth.uid() = user_id);

drop policy if exists "books_insert_own" on public.books;
create policy "books_insert_own"
on public.books
for insert
with check (auth.uid() = user_id);

drop policy if exists "books_update_own" on public.books;
create policy "books_update_own"
on public.books
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "books_delete_own" on public.books;
create policy "books_delete_own"
on public.books
for delete
using (auth.uid() = user_id);

drop policy if exists "chat_messages_select_own" on public.chat_messages;
create policy "chat_messages_select_own"
on public.chat_messages
for select
using (auth.uid() = user_id);

drop policy if exists "chat_messages_insert_own" on public.chat_messages;
create policy "chat_messages_insert_own"
on public.chat_messages
for insert
with check (auth.uid() = user_id);

drop policy if exists "chat_messages_delete_own" on public.chat_messages;
create policy "chat_messages_delete_own"
on public.chat_messages
for delete
using (auth.uid() = user_id);

drop policy if exists "insight_cards_select_own" on public.insight_cards;
create policy "insight_cards_select_own"
on public.insight_cards
for select
using (auth.uid() = user_id);

drop policy if exists "insight_cards_insert_own" on public.insight_cards;
create policy "insight_cards_insert_own"
on public.insight_cards
for insert
with check (auth.uid() = user_id);

drop policy if exists "insight_cards_update_own" on public.insight_cards;
create policy "insight_cards_update_own"
on public.insight_cards
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
