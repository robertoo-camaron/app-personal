-- esquema.sql: base de datos de la app personal (Supabase, Postgres).
-- Cada persona tiene su cuenta y ve SOLO lo suyo (RLS: user_id = auth.uid()). No hay nada compartido entre cuentas.
-- Recetas e ingredientes no viven aquí: vienen con la app (src/datos/recetas.json). Aquí solo van los precios de ODEPA,
-- que son públicos, y todo lo personal. Se puede correr más de una vez sin romper nada.

-- ============================================================ perfil (todas las variables de la persona)
create table if not exists perfiles (
  user_id     uuid primary key default auth.uid() references auth.users on delete cascade,
  nombre      text not null default '',
  config      jsonb not null default '{}',      -- cuerpo, metas, comida (alergias, gustos, estilo, personas, equipo, presupuesto...), finanzas, sueño, avisos
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

-- ============================================================ comida
create table if not exists menus (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  semana      date not null,                    -- lunes
  version     int not null default 1,
  presupuesto int not null,
  resultado   jsonb not null,                   -- salida de generador-menu.js: días, lista, costo, avisos, salidas
  estado      jsonb not null default '{}',      -- cambios de platos, lo comido, la compra marcada
  decision    jsonb,                            -- si no alcanzó: subir / bajar_proteina / pasarse
  generado    timestamptz not null default now(),
  creado      timestamptz not null default now(),
  unique (user_id, semana)
);

create table if not exists preferencias (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  receta_id   text not null,
  tipo        text not null check (tipo in ('encanta','no_mas')),
  creado      timestamptz not null default now(),
  unique (user_id, receta_id)
);

-- Precios públicos de ODEPA (los carga scripts/precios-odepa.mjs desde GitHub Actions con la clave de servicio).
create table if not exists precios_fuente (
  id          bigint generated always as identity primary key,
  ingrediente text not null,                    -- nombre del ingrediente en recetas.json
  fuente      text not null check (fuente in ('odepa_super','odepa_feria')),
  region      text not null,
  semana      date not null,
  clp_kg      int not null,
  clp_min     int,
  clp_max     int,
  producto    text,                             -- nombre del producto en ODEPA
  importado   timestamptz not null default now(),
  unique (ingrediente, fuente, region, semana)
);

-- Lo que la persona pagó: gana sobre ODEPA hasta que ODEPA se mueva más de 15 %.
create table if not exists precios_usuario (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  ingrediente text not null,
  clp_kg      int not null,
  fecha       date not null default current_date,
  odepa_al_corregir int,
  origen      text not null default 'manual' check (origen in ('manual','compra')),
  creado      timestamptz not null default now()
);

-- ============================================================ finanzas
create table if not exists movimientos (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  fecha       date not null default current_date,
  tipo        text not null default 'gasto' check (tipo in ('gasto','ingreso')),
  monto       int not null check (monto > 0),
  categoria   text not null default 'otros',
  nota        text,
  origen      text not null default 'app' check (origen in ('app','lista','atajo')),
  creado      timestamptz not null default now()
);
create index if not exists movimientos_fecha on movimientos (user_id, fecha);

create table if not exists metas_ahorro (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  nombre      text not null,
  objetivo    int not null check (objetivo > 0),
  ahorrado    int not null default 0,
  principal   boolean not null default false,
  creado      timestamptz not null default now()
);

-- ============================================================ fitness
create table if not exists pesos (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  fecha       date not null default current_date,
  kg          numeric(5,1) not null check (kg between 20 and 350),
  creado      timestamptz not null default now(),
  unique (user_id, fecha)
);
create table if not exists ejercicios (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  fecha       date not null default current_date,
  tipo        text not null,
  minutos     int not null check (minutos between 1 and 1440),
  nota        text,
  creado      timestamptz not null default now()
);
create table if not exists salud_diaria (   -- pasos y energía que manda el atajo de la mañana
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  fecha       date not null,
  pasos       int,
  energia_kcal int,
  creado      timestamptz not null default now(),
  unique (user_id, fecha)
);

-- ============================================================ sueño
create table if not exists sueno (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  fecha       date not null,                    -- el día en que se despertó
  acostarse   text,                             -- 'HH:MM'
  levantarse  text,
  horas_cama  numeric(4,2),
  nota        smallint check (nota between 1 and 5),
  origen      text not null default 'app' check (origen in ('app','atajo')),
  creado      timestamptz not null default now(),
  unique (user_id, fecha)
);

-- ============================================================ recordatorios
create table if not exists habitos (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  nombre      text not null,
  frecuencia  jsonb not null default '{"tipo":"diario"}',  -- diario | dias [0..6] | cada n desde | semanal | mensual | veces n | una_vez fecha
  momento     text not null default 'Durante el día',
  hora        text,                             -- 'HH:MM' si tiene aviso
  aviso       boolean not null default false,
  zona        text,                             -- Fitness / Finanzas / Sueño, solo para mostrar
  activo      boolean not null default true,
  orden       int not null default 0,
  creado      timestamptz not null default now()
);
create table if not exists habitos_hechos (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  habito_id   uuid not null references habitos on delete cascade,
  fecha       date not null,
  veces       int not null default 1,
  hora        text,
  creado      timestamptz not null default now(),
  unique (habito_id, fecha)
);

-- ============================================================ avisos (web push) y atajos
create table if not exists push_suscripciones (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  dispositivo text,
  fallos      int not null default 0,
  creado      timestamptz not null default now()
);
create table if not exists avisos_enviados (   -- para no repetir un aviso y respetar el máximo diario
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users on delete cascade,
  fecha       date not null,
  clave       text not null,
  enviado     timestamptz not null default now(),
  unique (user_id, fecha, clave)
);
create table if not exists atajo_tokens (      -- código personal que usan los atajos de Siri (se puede renovar)
  user_id     uuid primary key default auth.uid() references auth.users on delete cascade,
  token       text not null unique default encode(extensions.gen_random_bytes(18), 'hex'),
  creado      timestamptz not null default now()
);

-- ============================================================ seguridad (RLS): cada uno lo suyo
do $$
declare t text;
begin
  foreach t in array array['perfiles','menus','preferencias','precios_usuario','movimientos','metas_ahorro','pesos','ejercicios',
                           'salud_diaria','sueno','habitos','habitos_hechos','push_suscripciones','atajo_tokens'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists propio on %I', t);
    execute format('create policy propio on %I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
alter table precios_fuente enable row level security;
drop policy if exists leer on precios_fuente;
create policy leer on precios_fuente for select using (true);
alter table avisos_enviados enable row level security;  -- solo la clave de servicio (GitHub Actions) escribe y lee

-- un hábito hecho tiene que ser de un hábito propio
create or replace function habito_propio() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from habitos where id = new.habito_id and user_id = new.user_id) then
    raise exception 'hábito ajeno';
  end if;
  return new;
end $$;
drop trigger if exists habito_propio on habitos_hechos;
create trigger habito_propio before insert or update on habitos_hechos for each row execute function habito_propio();

-- ============================================================ atajos de Siri (sin iniciar sesión, con el código personal)
-- POST /rest/v1/rpc/atajo  {"token": "...", "tipo": "gasto|peso|sueno|salud", "datos": {...}}
create or replace function atajo(token text, tipo text, datos jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid; hoy date := (now() at time zone 'America/Santiago')::date; h numeric; a text; l text;
begin
  select user_id into uid from atajo_tokens t where t.token = atajo.token;
  if uid is null then raise exception 'Código no válido. Cópialo de nuevo desde Ajustes de la app.'; end if;
  if tipo = 'gasto' then
    insert into movimientos (user_id, fecha, tipo, monto, categoria, nota, origen)
    values (uid, hoy, 'gasto', round((datos->>'monto')::numeric)::int, coalesce(nullif(lower(datos->>'categoria'), ''), 'otros'), nullif(datos->>'nota', ''), 'atajo');
    return 'Anotado: $' || to_char(round((datos->>'monto')::numeric), 'FM999G999G999');
  elsif tipo = 'peso' then
    insert into pesos (user_id, fecha, kg) values (uid, hoy, replace(datos->>'kg', ',', '.')::numeric)
    on conflict (user_id, fecha) do update set kg = excluded.kg;
    return 'Peso anotado';
  elsif tipo = 'sueno' then
    a := left(datos->>'acostarse', 5); l := left(datos->>'levantarse', 5);
    h := coalesce(nullif(datos->>'horas', '')::numeric,
         case when a is not null and l is not null then
           mod((extract(epoch from l::time) - extract(epoch from a::time))::numeric + 86400, 86400) / 3600 end);
    insert into sueno (user_id, fecha, acostarse, levantarse, horas_cama, origen) values (uid, hoy, a, l, round(h, 2), 'atajo')
    on conflict (user_id, fecha) do update set acostarse = excluded.acostarse, levantarse = excluded.levantarse, horas_cama = excluded.horas_cama, origen = 'atajo';
    if datos ? 'pasos' or datos ? 'energia' then
      insert into salud_diaria (user_id, fecha, pasos, energia_kcal)
      values (uid, hoy - 1, nullif(datos->>'pasos', '')::numeric::int, nullif(datos->>'energia', '')::numeric::int)
      on conflict (user_id, fecha) do update set pasos = coalesce(excluded.pasos, salud_diaria.pasos), energia_kcal = coalesce(excluded.energia_kcal, salud_diaria.energia_kcal);
    end if;
    return 'Sueño anotado: ' || coalesce(to_char(h, 'FM90D0'), '?') || ' h en cama';
  else
    raise exception 'Tipo desconocido: %', tipo;
  end if;
end $$;
revoke all on function atajo(text, text, jsonb) from public;
grant execute on function atajo(text, text, jsonb) to anon, authenticated;

-- borrar mi cuenta y todo lo mío (Ajustes → Borrar mi cuenta)
create or replace function borrar_mi_cuenta() returns void language sql security definer set search_path = public as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function borrar_mi_cuenta() from public;
grant execute on function borrar_mi_cuenta() to authenticated;

-- ajustes de permisos (avisos del asesor de seguridad de Supabase)
alter function habito_propio() security invoker;
revoke execute on function habito_propio() from anon, authenticated, public;
revoke execute on function borrar_mi_cuenta() from anon, public;
grant execute on function borrar_mi_cuenta() to authenticated;
drop policy if exists nadie on avisos_enviados;
create policy nadie on avisos_enviados for select to authenticated using (false);

-- ---------------------------------------------------------------- secretos, funciones programadas
-- Los secretos viven en Vault (nunca en el repo): cron_token (se crea solo), vapid_publica y vapid_privada
-- (las crea la función "avisos" al llamarla con ?configurar). Solo la clave de servicio puede leerlos.
create or replace function public.secreto(nombre text)
returns text language sql security definer set search_path = '' stable as $$
  select decrypted_secret from vault.decrypted_secrets where name = nombre limit 1
$$;
revoke all on function public.secreto(text) from public, anon, authenticated;
grant execute on function public.secreto(text) to service_role;

create or replace function public.guardar_secreto(nombre text, valor text)
returns void language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  select id into v from vault.secrets where name = nombre;
  if v is null then perform vault.create_secret(valor, nombre);
  else perform vault.update_secret(v, valor); end if;
end $$;
revoke all on function public.guardar_secreto(text,text) from public, anon, authenticated;
grant execute on function public.guardar_secreto(text,text) to service_role;

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'cron_token') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(24),'hex'), 'cron_token');
  end if;
end $$;

-- Llama una Edge Function con el token de cron (cambia el ref si usas otro proyecto).
create or replace function public.llamar_funcion(nombre text)
returns bigint language sql security definer set search_path = '' as $$
  select net.http_post(
    'https://rhmrsnzikyjrxwoczngr.supabase.co/functions/v1/' || nombre,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type','application/json','x-cron', (select decrypted_secret from vault.decrypted_secrets where name='cron_token')),
    timeout_milliseconds := 60000)
$$;
revoke all on function public.llamar_funcion(text) from public, anon, authenticated;

-- Horarios en UTC (Chile en verano = UTC-3). ODEPA publica los viernes a mediodía.
select cron.schedule('precios-odepa-viernes', '0 18 * * 5', $$select public.llamar_funcion('precios-odepa')$$);
select cron.schedule('precios-odepa-martes', '0 18 * * 2', $$select public.llamar_funcion('precios-odepa')$$);
select cron.schedule('avisos-cada-10-min', '*/10 * * * *', $$select public.llamar_funcion('avisos')$$);
select cron.schedule('limpiar-respuestas-net', '30 4 * * *', $$delete from net._http_response where created < now() - interval '2 days'$$);
