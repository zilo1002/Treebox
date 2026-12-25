-- Banyanbaum Supabase 账号表
-- 在 Supabase Dashboard -> SQL Editor 里整段运行一次。
-- Auth 用户由 Supabase Auth 管理；这里只存个人信息和每日资讯收藏。
-- 两张表都开 RLS，且只能读写自己的行，前端 publishable key 因此可以公开。

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  display_name text not null default '',
  avatar_emoji text not null default '',
  avatar_color text not null default '#356B57',
  avatar_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.favorites (
  user_id uuid primary key references auth.users (id) on delete cascade,
  items jsonb not null default '[]'::jsonb,
  categories jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  constraint favorites_items_is_array check (jsonb_typeof(items) = 'array'),
  constraint favorites_categories_is_array check (jsonb_typeof(categories) = 'array')
);

alter table public.profiles enable row level security;
alter table public.favorites enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "favorites_select_own" on public.favorites;
create policy "favorites_select_own"
  on public.favorites for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "favorites_insert_own" on public.favorites;
create policy "favorites_insert_own"
  on public.favorites for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "favorites_update_own" on public.favorites;
create policy "favorites_update_own"
  on public.favorites for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "favorites_delete_own" on public.favorites;
create policy "favorites_delete_own"
  on public.favorites for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 新用户注册后自动建 profile；前端登录时也会补建，双保险。
create or replace function public.handle_new_banyanbaum_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_banyanbaum_auth_user_created on auth.users;
create trigger on_banyanbaum_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_banyanbaum_user();

-- 前端不能用 publishable key 直接删 Auth 用户，所以提供一个只能删自己的 RPC。
-- 函数不接受 user_id 参数，只认当前 JWT 的 auth.uid()，别人调也删不到别人。
create or replace function public.delete_current_user()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = current_user_id;
end;
$$;

revoke all on function public.delete_current_user() from public;
revoke all on function public.delete_current_user() from anon;
grant execute on function public.delete_current_user() to authenticated;

-- 已有项目补头像图片列（新项目上面的建表已包含）：
-- alter table public.profiles add column if not exists avatar_url text not null default '';
