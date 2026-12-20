-- Pendientes: tabla de entradas sincronizadas.
-- Ejecutar una vez en Supabase → SQL Editor.

create table if not exists public.items (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists items_user_id_idx on public.items (user_id);

-- Permisos explícitos: solo los usuarios con sesión iniciada usan la tabla.
-- Así funciona aunque el proyecto no dé acceso automático a las tablas nuevas.
revoke all on public.items from anon, authenticated;
grant select, insert, update on public.items to authenticated;

-- Cada usuario solo ve y modifica sus propias entradas
alter table public.items enable row level security;

drop policy if exists "items_select_own" on public.items;
create policy "items_select_own" on public.items
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "items_insert_own" on public.items;
create policy "items_insert_own" on public.items
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "items_update_own" on public.items;
create policy "items_update_own" on public.items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Fecha de servidor de la última modificación
create or replace function public.items_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists items_touch_updated_at on public.items;
create trigger items_touch_updated_at
  before update on public.items
  for each row execute function public.items_touch_updated_at();

-- Avisos en tiempo real entre dispositivos
do $$
begin
  alter publication supabase_realtime add table public.items;
exception when duplicate_object then null;
end;
$$;
