-- DAYBB — Sistema Profissional de Notificações Push (Supabase)
-- Execute este script uma única vez no SQL Editor do seu projeto Supabase.
-- Ele cria as tabelas de inscrições de aparelhos, lembretes unificados
-- (Trilha do dia, Tarefas, Hábitos e Modo Sono) e log anti-duplicação.
-- Não altera a tabela daybb_rankings nem o sistema de autenticação existente.

-- 1) Dispositivos inscritos para Web Push (vinculados ao user_id quando autenticado)
create table if not exists public.daybb_push_subscriptions (
  subscription_id text primary key,
  user_id uuid null references auth.users (id) on delete cascade,
  device_token_hash text not null,
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  platform text not null default 'unknown'
    check (platform in ('ios', 'android', 'desktop', 'unknown')),
  tz_offset_minutes integer not null default 180
    check (tz_offset_minutes between -840 and 840),
  notifications_enabled boolean not null default true,
  sleep_mode_enabled boolean not null default false,
  bedtime text not null default '22:30',
  last_push_at timestamptz null,
  last_error text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists daybb_push_subs_user_idx
  on public.daybb_push_subscriptions (user_id);

create index if not exists daybb_push_subs_active_idx
  on public.daybb_push_subscriptions (notifications_enabled)
  where notifications_enabled = true;

-- 2) Lembretes unificados por dispositivo/usuário
create table if not exists public.daybb_push_reminders (
  subscription_id text not null references public.daybb_push_subscriptions (subscription_id) on delete cascade,
  reminder_id text not null,
  user_id uuid null references auth.users (id) on delete cascade,
  source_type text not null default 'routine'
    check (source_type in ('routine', 'task', 'habit', 'bedtime')),
  title text not null,
  description text not null default '',
  emoji text not null default '🌸',
  reminder_time text null,
  target_date text null,
  frequency text null
    check (frequency is null or frequency in ('diario', 'dias-uteis', 'fds')),
  enabled boolean not null default true,
  completed boolean not null default false,
  snooze_until timestamptz null,
  updated_at timestamptz not null default now(),
  primary key (subscription_id, reminder_id)
);

create index if not exists daybb_push_reminders_user_idx
  on public.daybb_push_reminders (user_id);

create index if not exists daybb_push_reminders_due_idx
  on public.daybb_push_reminders (enabled, completed, reminder_time)
  where enabled = true and completed = false;

create index if not exists daybb_push_reminders_snooze_idx
  on public.daybb_push_reminders (snooze_until)
  where enabled = true and completed = false and snooze_until is not null;

-- 3) Log anti-duplicação (somente servidor via service_role)
create table if not exists public.daybb_push_dispatch_log (
  dispatch_key text primary key,
  dispatched_at timestamptz not null default now()
);

create index if not exists daybb_push_dispatch_log_time_idx
  on public.daybb_push_dispatch_log (dispatched_at);

-- Limpeza automática de logs antigos (>48h)
create or replace function public.daybb_prune_push_dispatch_log()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.daybb_push_dispatch_log
  where dispatched_at < now() - interval '48 hours';
$$;

-- Permissões de tabela
grant select, insert, update, delete on table public.daybb_push_subscriptions to authenticated;
grant select, insert, update, delete on table public.daybb_push_reminders to authenticated;
grant all on table public.daybb_push_subscriptions to service_role;
grant all on table public.daybb_push_reminders to service_role;
grant all on table public.daybb_push_dispatch_log to service_role;

-- Segurança (RLS): cada usuário autenticado só acessa os próprios aparelhos e lembretes.
-- O log de disparos não tem políticas públicas — é exclusivo do servidor (service_role).
alter table public.daybb_push_subscriptions enable row level security;
alter table public.daybb_push_reminders enable row level security;
alter table public.daybb_push_dispatch_log enable row level security;

drop policy if exists "daybb_push_subs_own_all" on public.daybb_push_subscriptions;
create policy "daybb_push_subs_own_all"
  on public.daybb_push_subscriptions
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "daybb_push_reminders_own_all" on public.daybb_push_reminders;
create policy "daybb_push_reminders_own_all"
  on public.daybb_push_reminders
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Opcional: exemplo para usar pg_cron + pg_net diretamente no Supabase (substitua URL e CRON_SECRET):
-- select cron.schedule(
--   'daybb-push-every-minute',
--   '* * * * *',
--   $$
--     select net.http_post(
--       url := 'https://SEU-DOMINIO.vercel.app/api/push/dispatch-due',
--       headers := jsonb_build_object(
--         'Content-Type', 'application/json',
--         'Authorization', 'Bearer SEU_CRON_SECRET'
--       ),
--       body := '{}'::jsonb
--     );
--   $$
-- );
