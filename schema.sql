-- RPG Nexus — banco de dados (Supabase → SQL Editor → cole tudo → Run)
-- Pode ser executado mais de uma vez.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null default 'Jogador'
);
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  system text not null,
  description text not null default '',
  status text not null default 'active',
  created_at timestamptz not null default now()
);
create table if not exists public.campaign_members (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'player' check (role in ('owner','player')),
  joined_at timestamptz not null default now(),
  primary key (campaign_id, user_id)
);
create table if not exists public.campaign_invites (
  token uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  created_by uuid not null default auth.uid(),
  expires_at timestamptz not null default now() + interval '14 days',
  max_uses int not null default 20,
  uses int not null default 0
);
create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  name text not null,
  player_name text not null default '',
  system text not null,
  sheet_file text,
  sheet_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.campaign_assets (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null default '',
  data jsonb not null default '{}'::jsonb,
  visible boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.campaign_assets add column if not exists visible boolean not null default false;
create table if not exists public.campaign_state (
  campaign_id uuid primary key references public.campaigns(id) on delete cascade,
  data jsonb not null default '{}'::jsonb
);
create table if not exists public.campaign_rolls (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  character_id uuid references public.characters(id) on delete set null,
  who text not null default '',
  label text not null default '',
  total text not null default '',
  secret boolean not null default false,
  created_at timestamptz not null default now()
);

-- Funções auxiliares (security definer evita recursão nas regras)
create or replace function public.is_master(cid uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from campaigns where id = cid and owner_id = auth.uid()) $$;

create or replace function public.is_member(cid uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select public.is_master(cid) or exists(select 1 from campaign_members where campaign_id = cid and user_id = auth.uid()) $$;

create or replace function public.shares_campaign(uid uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from campaign_members a join campaign_members b using (campaign_id)
                 where a.user_id = auth.uid() and b.user_id = uid) $$;

-- Perfil criado automaticamente (conta Google ou usuário/senha)
create or replace function public.nexus_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, username) values (new.id, left(coalesce(
    new.raw_user_meta_data->>'username', new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name', 'Jogador'), 60))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists nexus_on_user on auth.users;
create trigger nexus_on_user after insert on auth.users for each row execute function public.nexus_new_user();
insert into public.profiles(id, username)
  select id, left(coalesce(raw_user_meta_data->>'username', raw_user_meta_data->>'full_name', 'Jogador'), 60) from auth.users
  on conflict (id) do nothing;

-- Quem cria a campanha vira mestre
create or replace function public.nexus_new_campaign() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into campaign_members(campaign_id, user_id, role) values (new.id, new.owner_id, 'owner')
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists nexus_on_campaign on public.campaigns;
create trigger nexus_on_campaign after insert on public.campaigns for each row execute function public.nexus_new_campaign();

-- Quem sai da campanha leva o personagem junto
create or replace function public.nexus_member_left() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update characters set campaign_id = null where campaign_id = old.campaign_id and owner_id = old.user_id;
  return old;
end $$;
drop trigger if exists nexus_on_leave on public.campaign_members;
create trigger nexus_on_leave after delete on public.campaign_members for each row execute function public.nexus_member_left();

-- Convites
drop function if exists public.preview_campaign_invite(uuid);
create function public.preview_campaign_invite(invite_token uuid)
returns table(campaign_id uuid, campaign_name text, campaign_system text, campaign_description text)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, c.system, c.description from campaign_invites i join campaigns c on c.id = i.campaign_id
  where i.token = invite_token and i.expires_at > now() and i.uses < i.max_uses and auth.uid() is not null
$$;

drop function if exists public.accept_campaign_invite(uuid);
create function public.accept_campaign_invite(invite_token uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv campaign_invites;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta para aceitar o convite.'; end if;
  select * into inv from campaign_invites where token = invite_token for update;
  if inv.token is null or inv.expires_at <= now() then raise exception 'Convite inválido ou expirado.'; end if;
  if exists(select 1 from campaign_members m where m.campaign_id = inv.campaign_id and m.user_id = auth.uid()) then
    return inv.campaign_id;
  end if;
  if inv.uses >= inv.max_uses then raise exception 'Este convite atingiu o limite de usos.'; end if;
  insert into campaign_members(campaign_id, user_id, role) values (inv.campaign_id, auth.uid(), 'player');
  update campaign_invites set uses = uses + 1 where token = invite_token;
  return inv.campaign_id;
end $$;

-- O mestre ajusta SOMENTE vida e energia das fichas da própria mesa
create or replace function public.master_set_vital(cid uuid, field text, value int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if field not in ('vidaAt','pnAt','pvAtual','peAtual') then raise exception 'Campo não permitido.'; end if;
  update characters set updated_at = now(), sheet_data = sheet_data || jsonb_build_object(field, value::text,
           '_mestre', jsonb_build_object('campo', field, 'valor', value::text, 'em', clock_timestamp()::text))
   where id = cid and campaign_id is not null and public.is_master(campaign_id);
  if not found then raise exception 'Sem permissão para alterar esta ficha.'; end if;
end $$;

-- Grupo da campanha: jogadores veem nomes, nunca a ficha dos outros
create or replace function public.campaign_party(cid uuid)
returns table(user_id uuid, role text, username text, joined_at timestamptz, characters text)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, coalesce(p.username,'Jogador'), m.joined_at,
         (select string_agg(c.name, ', ' order by c.created_at) from characters c where c.campaign_id = cid and c.owner_id = m.user_id)
  from campaign_members m left join profiles p on p.id = m.user_id
  where m.campaign_id = cid and public.is_member(cid) order by m.joined_at
$$;

-- Segurança por linha: apaga regras antigas e recria
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' and tablename in
    ('profiles','campaigns','campaign_members','campaign_invites','characters','campaign_assets','campaign_state','campaign_rolls')
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
end $$;

alter table public.profiles enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_members enable row level security;
alter table public.campaign_invites enable row level security;
alter table public.characters enable row level security;
alter table public.campaign_assets enable row level security;
alter table public.campaign_state enable row level security;
alter table public.campaign_rolls enable row level security;

create policy p_sel on public.profiles for select to authenticated using (id = auth.uid() or public.shares_campaign(id));
create policy p_upd on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy c_sel on public.campaigns for select to authenticated using (owner_id = auth.uid() or public.is_member(id));
create policy c_ins on public.campaigns for insert to authenticated with check (owner_id = auth.uid());
create policy c_upd on public.campaigns for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy c_del on public.campaigns for delete to authenticated using (owner_id = auth.uid());

create policy m_sel on public.campaign_members for select to authenticated using (public.is_member(campaign_id));
create policy m_del on public.campaign_members for delete to authenticated
  using (role <> 'owner' and (user_id = auth.uid() or public.is_master(campaign_id)));

create policy i_all on public.campaign_invites for all to authenticated
  using (public.is_master(campaign_id)) with check (public.is_master(campaign_id) and created_by = auth.uid());

create policy ch_sel on public.characters for select to authenticated
  using (owner_id = auth.uid() or (campaign_id is not null and public.is_master(campaign_id)));
create policy ch_ins on public.characters for insert to authenticated
  with check (owner_id = auth.uid() and (campaign_id is null or public.is_member(campaign_id)));
create policy ch_upd on public.characters for update to authenticated using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (campaign_id is null or public.is_member(campaign_id)));
create policy ch_del on public.characters for delete to authenticated using (owner_id = auth.uid());

-- Anotações são privadas do autor; o resto é do mestre e só aparece quando revelado
create policy a_sel on public.campaign_assets for select to authenticated using (
  public.is_member(campaign_id) and (created_by = auth.uid() or visible or (public.is_master(campaign_id) and kind <> 'note')));
create policy a_ins on public.campaign_assets for insert to authenticated with check (
  created_by = auth.uid() and public.is_member(campaign_id) and (kind = 'note' or public.is_master(campaign_id)));
create policy a_upd on public.campaign_assets for update to authenticated
  using (public.is_member(campaign_id) and (created_by = auth.uid() or (public.is_master(campaign_id) and kind <> 'note')))
  with check (public.is_member(campaign_id) and (kind = 'note' or public.is_master(campaign_id)));
create policy a_del on public.campaign_assets for delete to authenticated
  using (public.is_member(campaign_id) and (created_by = auth.uid() or (public.is_master(campaign_id) and kind <> 'note')));

create policy s_sel on public.campaign_state for select to authenticated using (public.is_member(campaign_id));
create policy s_all on public.campaign_state for all to authenticated
  using (public.is_master(campaign_id)) with check (public.is_master(campaign_id));

create policy r_sel on public.campaign_rolls for select to authenticated
  using (public.is_member(campaign_id) and (not secret or user_id = auth.uid() or public.is_master(campaign_id)));
create policy r_ins on public.campaign_rolls for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(campaign_id)
    and (character_id is null or exists(select 1 from public.characters c where c.id = character_id and c.owner_id = auth.uid())));
create policy r_del on public.campaign_rolls for delete to authenticated using (public.is_master(campaign_id));

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.campaigns, public.campaign_members, public.campaign_invites,
  public.characters, public.campaign_assets, public.campaign_state, public.campaign_rolls to authenticated;
revoke execute on function public.preview_campaign_invite(uuid), public.accept_campaign_invite(uuid),
  public.master_set_vital(uuid,text,int), public.campaign_party(uuid) from public, anon;
grant execute on function public.preview_campaign_invite(uuid), public.accept_campaign_invite(uuid),
  public.master_set_vital(uuid,text,int), public.campaign_party(uuid) to authenticated;

-- Atualização ao vivo (Realtime)
do $$ declare t text; begin
  foreach t in array array['characters','campaign_rolls','campaign_state','campaign_assets','campaign_members'] loop
    if exists(select 1 from pg_publication where pubname = 'supabase_realtime') and not exists(
      select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t)
    then execute format('alter publication supabase_realtime add table public.%I', t); end if;
  end loop;
end $$;
