-- DAYBB — Tabela de Ranking Global (Desafio 100.000 pts -> R$ 10.000)
-- Execute este script uma única vez no SQL Editor do seu projeto Supabase.
-- Ele inclui automaticamente TODAS as contas já existentes em auth.users,
-- garante que toda nova conta entre no ranking automaticamente e suporta
-- foto de perfil, @username e bio editáveis.

create table if not exists public.daybb_rankings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Participante',
  username text null,
  bio text null,
  avatar_url text null,
  points integer not null default 0 check (points >= 0),
  streak integer not null default 0 check (streak >= 0),
  tasks_completed integer not null default 0 check (tasks_completed >= 0),
  habits_completed integer not null default 0 check (habits_completed >= 0),
  focus_minutes integer not null default 0 check (focus_minutes >= 0),
  sleep_nights integer not null default 0 check (sleep_nights >= 0),
  reached_100k_at timestamptz null,
  updated_at timestamptz not null default now()
);

-- Compatibilidade caso a tabela já exista de uma execução anterior
alter table public.daybb_rankings add column if not exists username text null;
alter table public.daybb_rankings add column if not exists bio text null;
alter table public.daybb_rankings add column if not exists avatar_url text null;
alter table public.daybb_rankings add column if not exists created_at timestamptz not null default now();

create index if not exists daybb_rankings_order_idx
  on public.daybb_rankings (reached_100k_at asc nulls last, points desc, updated_at asc);

-- Carimba updated_at, higieniza perfil, aplica ANTI-TRAPAÇA no servidor (máx. 555 pts/dia)
-- baseado na data real de criação da conta em auth.users e mantém reached_100k_at imutável
create or replace function public.daybb_rankings_stamp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  auth_created_at timestamptz;
  account_days integer;
  max_points integer;
begin
  new.display_name := left(coalesce(nullif(trim(new.display_name), ''), 'Participante'), 48);
  new.username := nullif(left(lower(regexp_replace(coalesce(new.username, ''), '[^a-zA-Z0-9._]', '', 'g')), 24), '');
  new.bio := nullif(left(trim(coalesce(new.bio, '')), 140), '');
  if new.avatar_url is not null and length(new.avatar_url) > 95000 then
    new.avatar_url := null;
  end if;

  -- Usa a data real de criação da conta no auth.users (impossível falsificar pelo cliente)
  select u.created_at into auth_created_at
  from auth.users u
  where u.id = new.user_id;

  if tg_op = 'INSERT' then
    new.created_at := coalesce(auth_created_at, now());
  else
    new.created_at := coalesce(auth_created_at, old.created_at, now());
  end if;

  account_days := greatest(
    1,
    ((now() at time zone 'utc')::date - (new.created_at at time zone 'utc')::date) + 1
  );

  -- Limites diários anti-trapaça por categoria
  new.tasks_completed := least(greatest(coalesce(new.tasks_completed, 0), 0), account_days * 5);
  new.habits_completed := least(greatest(coalesce(new.habits_completed, 0), 0), account_days * 5);
  new.focus_minutes := least(greatest(coalesce(new.focus_minutes, 0), 0), account_days * 90);
  new.sleep_nights := least(greatest(coalesce(new.sleep_nights, 0), 0), account_days);
  new.streak := least(greatest(coalesce(new.streak, 0), 0), account_days);

  -- Teto máximo de pontos coerente com as regras do app (555 pts/dia => mín. 181 dias para 100k)
  max_points := least(
    account_days * 555,
    new.tasks_completed * 25
      + new.habits_completed * 20
      + account_days * 60
      + new.focus_minutes * 2
      + new.sleep_nights * 50
      + new.streak * 40
  );
  new.points := least(greatest(coalesce(new.points, 0), 0), max_points);
  new.updated_at := now();

  if tg_op = 'INSERT' then
    if new.points >= 100000 and account_days >= 181 then
      new.reached_100k_at := now();
    else
      new.reached_100k_at := null;
    end if;
  else
    if old.reached_100k_at is not null and account_days >= 181 then
      new.reached_100k_at := old.reached_100k_at;
    elsif new.points >= 100000 and account_days >= 181 then
      new.reached_100k_at := now();
    else
      new.reached_100k_at := null;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_daybb_rankings_stamp on public.daybb_rankings;
create trigger trg_daybb_rankings_stamp
  before insert or update on public.daybb_rankings
  for each row
  execute function public.daybb_rankings_stamp();

-- Insere automaticamente toda nova conta criada em auth.users no ranking
create or replace function public.daybb_rankings_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  safe_name text;
begin
  safe_name := left(
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(new.raw_user_meta_data->>'name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Participante'
    ),
    48
  );

  insert into public.daybb_rankings (user_id, display_name, username, bio, points)
  values (
    new.id,
    safe_name,
    nullif(trim(coalesce(new.raw_user_meta_data->>'username', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data->>'bio', '')), ''),
    0
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists trg_daybb_rankings_new_user on auth.users;
create trigger trg_daybb_rankings_new_user
  after insert on auth.users
  for each row
  execute function public.daybb_rankings_handle_new_user();

-- Importa IMEDIATAMENTE todas as contas já cadastradas em auth.users (sem expor e-mail)
insert into public.daybb_rankings (user_id, display_name, username, bio, points)
select
  u.id,
  left(
    coalesce(
      nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(u.raw_user_meta_data->>'name'), ''),
      nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
      'Participante'
    ),
    48
  ),
  nullif(trim(coalesce(u.raw_user_meta_data->>'username', '')), ''),
  nullif(trim(coalesce(u.raw_user_meta_data->>'bio', '')), ''),
  0
from auth.users u
on conflict (user_id) do nothing;

-- Recalcula/aplica o teto anti-trapaça nas linhas já existentes
update public.daybb_rankings set points = points;

-- Permissões de tabela (corrige o erro "permission denied for table daybb_rankings")
grant usage on schema public to anon, authenticated;
grant select, insert, update on table public.daybb_rankings to authenticated;

-- Segurança (RLS): todos autenticados veem o ranking e perfis públicos (sem expor e-mail),
-- cada conta só altera a própria linha.
alter table public.daybb_rankings enable row level security;

drop policy if exists "daybb_rankings_select_all" on public.daybb_rankings;
create policy "daybb_rankings_select_all"
  on public.daybb_rankings
  for select
  to authenticated
  using (true);

drop policy if exists "daybb_rankings_insert_own" on public.daybb_rankings;
create policy "daybb_rankings_insert_own"
  on public.daybb_rankings
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "daybb_rankings_update_own" on public.daybb_rankings;
create policy "daybb_rankings_update_own"
  on public.daybb_rankings
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

do $$
begin
  alter publication supabase_realtime add table public.daybb_rankings;
exception
  when duplicate_object then null;
end;
$$;
