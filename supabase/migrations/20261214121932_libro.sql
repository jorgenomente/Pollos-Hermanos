begin;
create table public.movimientos (
 usuario uuid not null default auth.uid() references auth.users(id) on delete cascade,
 id uuid not null,
 fecha timestamptz not null,
 datos jsonb not null check (jsonb_typeof(datos)='object' and octet_length(datos::text)<4096),
 primary key(usuario,id)
);
alter table public.movimientos enable row level security;
revoke all on public.movimientos from public, anon, authenticated;
grant select,insert on public.movimientos to authenticated;
create policy lectura on public.movimientos for select to authenticated using ((select auth.uid())=usuario);
create policy escritura on public.movimientos for insert to authenticated with check ((select auth.uid())=usuario);
commit;
