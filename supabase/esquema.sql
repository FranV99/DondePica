-- ════════════════════════════════════════════════════════════════════════════
-- DóndePica · base de datos (Supabase)
--
-- Pégalo entero en Supabase → SQL Editor → New query → Run. Se puede volver a
-- ejecutar sin perder datos (todo usa «if not exists» / «or replace»).
--
-- Tablas
--   perfiles      alias y rol de cada cuenta (usuario, moderador, admin)
--   favoritos     masas de agua, especies y zonas guardadas por cada usuario
--   aportaciones  lo que envía la comunidad, con su foto y su estado de revisión
--   especies      cambios a las especies hechos desde la gestión (solo lo que cambia)
--   cebos         fotos y datos de señuelos y cebos editados o añadidos
--   citas         peces añadidos a una masa de agua (con su foto) desde la gestión
-- Almacenamiento
--   aportes       fotos de las aportaciones (carpeta = id del usuario)
-- ════════════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────── perfiles
create table if not exists public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  alias text unique check (char_length(alias) between 2 and 40),
  nombre text check (char_length(nombre) <= 80),
  rol text not null default 'usuario' check (rol in ('usuario', 'moderador', 'admin')),
  creado timestamptz not null default now()
);

-- rol de quien hace la consulta (security definer: no depende de las políticas de perfiles)
create or replace function public.rol_actual() returns text
language sql stable security definer set search_path = public as $$
  select rol from public.perfiles where id = auth.uid()
$$;
create or replace function public.es_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.rol_actual() in ('moderador', 'admin'), false)
$$;
create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.rol_actual() = 'admin', false)
$$;

-- al registrarse se crea su perfil con el alias elegido (si está cogido, se le añade un número)
create or replace function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  base text := left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'alias'), ''), split_part(new.email, '@', 1)), 34);
  candidato text;
  n int := 0;
begin
  if char_length(base) < 2 then base := 'pescador'; end if;
  candidato := base;
  while exists (select 1 from public.perfiles where lower(alias) = lower(candidato)) loop
    n := n + 1;
    candidato := base || n;
  end loop;
  insert into public.perfiles (id, alias) values (new.id, candidato) on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users for each row execute function public.crear_perfil();

-- nadie puede cambiarse el rol a sí mismo; solo un administrador cambia roles
create or replace function public.proteger_rol() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.rol is distinct from old.rol then
    if auth.uid() is null then return new; end if; -- desde el panel de Supabase (SQL Editor)
    if not public.es_admin() then raise exception 'Solo un administrador puede cambiar roles'; end if;
    if new.id = auth.uid() then raise exception 'No puedes cambiar tu propio rol'; end if;
  end if;
  return new;
end;
$$;
drop trigger if exists proteger_rol on public.perfiles;
create trigger proteger_rol before update on public.perfiles for each row execute function public.proteger_rol();

alter table public.perfiles enable row level security;
drop policy if exists "perfiles: cada uno ve el suyo y el equipo todos" on public.perfiles;
create policy "perfiles: cada uno ve el suyo y el equipo todos" on public.perfiles
  for select using (id = auth.uid() or public.es_staff());
drop policy if exists "perfiles: cada uno edita el suyo y el admin todos" on public.perfiles;
create policy "perfiles: cada uno edita el suyo y el admin todos" on public.perfiles
  for update using (id = auth.uid() or public.es_admin()) with check (id = auth.uid() or public.es_admin());

-- lista de usuarios con su correo (solo administradores)
create or replace function public.listar_usuarios()
returns table (id uuid, email text, alias text, rol text, creado timestamptz, ultimo_acceso timestamptz, aportaciones bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'Solo para administradores'; end if;
  return query
    select p.id, u.email::text, p.alias, p.rol, p.creado, u.last_sign_in_at,
           (select count(*) from public.aportaciones a where a.usuario_id = p.id)
    from public.perfiles p join auth.users u on u.id = p.id
    order by p.creado desc;
end;
$$;

-- ─────────────────────────────────────────── favoritos
create table if not exists public.favoritos (
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  tipo text not null check (tipo in ('masa', 'especie', 'zona')),
  ref text not null check (char_length(ref) <= 120),
  nombre text check (char_length(nombre) <= 200),
  creado timestamptz not null default now(),
  primary key (usuario_id, tipo, ref)
);
alter table public.favoritos enable row level security;
drop policy if exists "favoritos: solo los propios" on public.favoritos;
create policy "favoritos: solo los propios" on public.favoritos
  for all using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

-- ─────────────────────────────────────────── aportaciones
create table if not exists public.aportaciones (
  id bigint generated always as identity primary key,
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  tipo text not null check (char_length(tipo) <= 40),
  titulo text check (char_length(titulo) <= 300),
  datos jsonb not null default '{}'::jsonb,
  foto_path text,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'rechazada')),
  nota_revision text,
  revisado_por uuid references public.perfiles (id) on delete set null,
  revisado timestamptz,
  creado timestamptz not null default now()
);
create index if not exists aportaciones_estado on public.aportaciones (estado, creado desc);
create index if not exists aportaciones_usuario on public.aportaciones (usuario_id, creado desc);

-- un usuario solo puede crear aportaciones pendientes y a su nombre; los campos de revisión
-- solo los cambia el equipo
create or replace function public.proteger_aportacion() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and not public.es_staff() then
      new.estado := 'pendiente';
      new.nota_revision := null;
      new.revisado_por := null;
      new.revisado := null;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists proteger_aportacion on public.aportaciones;
create trigger proteger_aportacion before insert on public.aportaciones for each row execute function public.proteger_aportacion();

alter table public.aportaciones enable row level security;
drop policy if exists "aportaciones: crear las propias" on public.aportaciones;
create policy "aportaciones: crear las propias" on public.aportaciones
  for insert with check (usuario_id = auth.uid());
drop policy if exists "aportaciones: ver las propias, las aprobadas y el equipo todas" on public.aportaciones;
create policy "aportaciones: ver las propias, las aprobadas y el equipo todas" on public.aportaciones
  for select using (usuario_id = auth.uid() or estado = 'aprobada' or public.es_staff());
drop policy if exists "aportaciones: el equipo revisa" on public.aportaciones;
create policy "aportaciones: el equipo revisa" on public.aportaciones
  for update using (public.es_staff()) with check (public.es_staff());
drop policy if exists "aportaciones: borrar las propias pendientes o el equipo" on public.aportaciones;
create policy "aportaciones: borrar las propias pendientes o el equipo" on public.aportaciones
  for delete using ((usuario_id = auth.uid() and estado = 'pendiente') or public.es_staff());

-- ─────────────────────────────────────────── especies y cebos (catálogo editable)
create table if not exists public.especies (
  id text primary key check (id ~ '^[a-z0-9_]{2,40}$'),
  datos jsonb not null,
  actualizado timestamptz not null default now(),
  actualizado_por uuid references public.perfiles (id) on delete set null
);
create table if not exists public.cebos (
  id text primary key check (id ~ '^[a-z0-9_]{2,40}$'),
  nombre text not null,
  tipo text not null default 'senuelo' check (tipo in ('senuelo', 'mosca', 'cebo')),
  descripcion text,
  foto jsonb,
  actualizado timestamptz not null default now(),
  actualizado_por uuid references public.perfiles (id) on delete set null
);
alter table public.especies enable row level security;
alter table public.cebos enable row level security;
drop policy if exists "especies: lectura pública" on public.especies;
create policy "especies: lectura pública" on public.especies for select using (true);
drop policy if exists "especies: el equipo edita" on public.especies;
create policy "especies: el equipo edita" on public.especies for all using (public.es_staff()) with check (public.es_staff());
drop policy if exists "cebos: lectura pública" on public.cebos;
create policy "cebos: lectura pública" on public.cebos for select using (true);
drop policy if exists "cebos: el equipo edita" on public.cebos;
create policy "cebos: el equipo edita" on public.cebos for all using (public.es_staff()) with check (public.es_staff());

-- ─────────────────────────────────────────── citas
-- Peces añadidos a una masa de agua desde la gestión (normalmente a partir de una aportación,
-- con su foto). El visor los suma a las especies de esa masa.
create table if not exists public.citas (
  id bigint generated always as identity primary key,
  masa_id text not null check (char_length(masa_id) <= 80),
  masa_nombre text,
  especie_id text not null check (char_length(especie_id) <= 40),
  foto_url text,
  autor text check (char_length(autor) <= 80),
  fecha text check (char_length(fecha) <= 60),
  nota text check (char_length(nota) <= 500),
  aportacion_id bigint references public.aportaciones (id) on delete set null,
  creado timestamptz not null default now(),
  creado_por uuid references public.perfiles (id) on delete set null
);
create index if not exists citas_masa on public.citas (masa_id);
alter table public.citas enable row level security;
drop policy if exists "citas: lectura pública" on public.citas;
create policy "citas: lectura pública" on public.citas for select using (true);
drop policy if exists "citas: el equipo edita" on public.citas;
create policy "citas: el equipo edita" on public.citas for all using (public.es_staff()) with check (public.es_staff());

-- ─────────────────────────────────────────── permisos (Supabase los da por defecto; se dejan explícitos)
grant select, update on public.perfiles to authenticated;
grant select, insert, delete on public.favoritos to authenticated;
grant select, insert, update, delete on public.aportaciones to authenticated;
grant select on public.aportaciones to anon;
grant select on public.especies, public.cebos to anon, authenticated;
grant insert, update, delete on public.especies, public.cebos to authenticated;
grant select on public.citas to anon, authenticated;
grant insert, update, delete on public.citas to authenticated;
grant execute on function public.listar_usuarios() to authenticated;
grant execute on function public.rol_actual(), public.es_staff(), public.es_admin() to anon, authenticated;

-- ─────────────────────────────────────────── fotos (Storage)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('aportes', 'aportes', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "aportes: cada usuario sube a su carpeta" on storage.objects;
create policy "aportes: cada usuario sube a su carpeta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'aportes' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "aportes: borrar las propias o el equipo" on storage.objects;
create policy "aportes: borrar las propias o el equipo" on storage.objects
  for delete to authenticated
  using (bucket_id = 'aportes' and ((storage.foldername(name))[1] = auth.uid()::text or public.es_staff()));

-- ════════════════════════════════════════════════════════════════════════════
-- Después de crear tu cuenta en la web, hazte administrador (cambia el correo):
--
--   update public.perfiles set rol = 'admin'
--   where id = (select id from auth.users where email = 'tu@correo.com');
-- ════════════════════════════════════════════════════════════════════════════
