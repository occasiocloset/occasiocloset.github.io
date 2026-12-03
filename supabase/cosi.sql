-- =====================================================================
-- OCCASIO · Cosi (asesor de estilo)
-- Ejecútalo una vez en Supabase › SQL Editor. Se puede repetir sin problema.
-- =====================================================================

-- 1. Lo que Cosi aprende de cada usuaria (gustos y valoraciones de looks).
--    Tabla aparte de «perfiles» para que las amigas NO puedan verlo:
--    solo la propia usuaria lee y escribe su fila.
create table if not exists public.cosi_preferencias (
  usuaria     uuid primary key default auth.uid() references public.perfiles(id) on delete cascade,
  datos       jsonb not null default '{}'::jsonb,
  actualizado timestamptz not null default now()
);
alter table public.cosi_preferencias enable row level security;

drop policy if exists cosi_pref_ver on public.cosi_preferencias;
create policy cosi_pref_ver on public.cosi_preferencias for select to authenticated
  using (usuaria = auth.uid());
drop policy if exists cosi_pref_crear on public.cosi_preferencias;
create policy cosi_pref_crear on public.cosi_preferencias for insert to authenticated
  with check (usuaria = auth.uid());
drop policy if exists cosi_pref_editar on public.cosi_preferencias;
create policy cosi_pref_editar on public.cosi_preferencias for update to authenticated
  using (usuaria = auth.uid()) with check (usuaria = auth.uid());
drop policy if exists cosi_pref_borrar on public.cosi_preferencias;
create policy cosi_pref_borrar on public.cosi_preferencias for delete to authenticated
  using (usuaria = auth.uid());

-- 2. Contador de uso de la IA por día (para poner un límite y controlar el gasto).
--    Solo lo usa la función «cosi» con su clave interna; nadie más puede leerlo.
--    Las visitantes sin cuenta se cuentan por una huella cifrada de su IP, nunca la IP.
create table if not exists public.cosi_uso (
  clave text not null,
  dia   date not null default current_date,
  n     int  not null default 0,
  primary key (clave, dia)
);
alter table public.cosi_uso enable row level security;   -- sin políticas: cerrada para la app

create or replace function public.cosi_contar(p_clave text)
returns int
language sql
security definer
set search_path = public
as $$
  insert into public.cosi_uso as u (clave, dia, n) values (p_clave, current_date, 1)
  on conflict (clave, dia) do update set n = u.n + 1
  returning n;
$$;
revoke all on function public.cosi_contar(text) from public, anon, authenticated;
grant execute on function public.cosi_contar(text) to service_role;

-- Limpieza: borra contadores de hace más de 30 días cada vez que se ejecuta este archivo
delete from public.cosi_uso where dia < current_date - 30;
