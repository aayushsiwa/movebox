-- MoveBox: initial schema. Run once on a new Supabase project.
create extension if not exists pg_trgm with schema extensions;
create schema if not exists private;

-- Tables ---------------------------------------------------------------
create table public.households (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  invite_code     text not null unique default replace(gen_random_uuid()::text, '-', ''),
  next_box_number int  not null default 1
);

create table public.household_members (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  display_name text not null,
  role         text not null default 'member' check (role in ('owner','member'))
);

create table public.boxes (
  id               uuid primary key default gen_random_uuid(),
  household_id     uuid not null references public.households(id) on delete cascade,
  number           int  not null,  -- set by trigger
  name             text not null,
  destination_room text,
  status           text not null default 'packing'
                   check (status in ('packing','sealed','moved','unpacked')),
  is_fragile       boolean not null default false,
  notes            text,
  created_by       uuid default auth.uid() references auth.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (household_id, number),
  unique (id, household_id)
);

create table public.items (
  id               uuid primary key default gen_random_uuid(),
  household_id     uuid not null references public.households(id) on delete cascade,
  box_id           uuid,            -- null = loose asset
  name             text not null default 'Unnamed item',
  quantity         int  not null default 1 check (quantity > 0),
  is_fragile       boolean not null default false,
  destination_room text,
  notes            text,
  created_by       uuid default auth.uid() references auth.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (id, household_id),
  foreign key (box_id, household_id) references public.boxes (id, household_id)
);

create table public.photos (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  box_id       uuid,
  item_id      uuid,
  kind         text not null check (kind in ('outside','contents','item')),
  path         text not null unique
               check (path like household_id::text || '/%'),
  created_at   timestamptz not null default now(),
  check (num_nonnulls(box_id, item_id) = 1),
  foreign key (box_id, household_id) references public.boxes (id, household_id) on delete cascade,
  foreign key (item_id, household_id) references public.items (id, household_id) on delete cascade
);

create index on public.household_members (household_id);
create index on public.items (household_id);
create index on public.items (box_id);
create index on public.photos (household_id);
create index on public.photos (box_id);
create index on public.photos (item_id);
create index on public.items using gin (name extensions.gin_trgm_ops);

-- Helpers --------------------------------------------------------------
create function private.my_household() returns uuid
language sql stable security definer set search_path = '' as $$
  select household_id from public.household_members where user_id = (select auth.uid())
$$;

create function private.assign_box_number() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.households set next_box_number = next_box_number + 1
  where id = new.household_id
  returning next_box_number - 1 into new.number;
  return new;
end $$;
create trigger box_number before insert on public.boxes
  for each row execute function private.assign_box_number();

create function private.touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger touch_boxes before update on public.boxes
  for each row execute function private.touch();
create trigger touch_items before update on public.items
  for each row execute function private.touch();

create function private.create_household(p_name text, p_display text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  insert into public.households (name) values (p_name) returning id into hid;
  insert into public.household_members values (auth.uid(), hid, p_display, 'owner');
  return hid;
end $$;

create function private.join_household(p_code text, p_display text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id into hid from public.households where invite_code = p_code;
  if hid is null then raise exception 'Invalid invite code'; end if;
  insert into public.household_members values (auth.uid(), hid, p_display, 'member');
  return hid;
end $$;

-- Public wrappers callable from the app with supabase.rpc()
create function public.create_household(p_name text, p_display text) returns uuid
language sql set search_path = '' as $$ select private.create_household(p_name, p_display) $$;
create function public.join_household(p_code text, p_display text) returns uuid
language sql set search_path = '' as $$ select private.join_household(p_code, p_display) $$;

revoke execute on all functions in schema private from public;
revoke execute on function public.create_household(text,text), public.join_household(text,text) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.my_household(), private.create_household(text,text),
  private.join_household(text,text) to authenticated;
grant execute on function public.create_household(text,text), public.join_household(text,text) to authenticated;

-- Access ---------------------------------------------------------------
alter table public.households        enable row level security;
alter table public.household_members enable row level security;
alter table public.boxes             enable row level security;
alter table public.items             enable row level security;
alter table public.photos            enable row level security;

revoke all on public.households, public.household_members, public.boxes,
  public.items, public.photos from anon, authenticated;

grant select on public.households, public.household_members to authenticated;
grant select, insert, delete on public.boxes, public.items, public.photos to authenticated;
grant update (name, destination_room, status, is_fragile, notes) on public.boxes to authenticated;
grant update (box_id, name, quantity, is_fragile, destination_room, notes) on public.items to authenticated;

create policy read_own on public.households for select to authenticated
  using (id = (select private.my_household()));
create policy read_family on public.household_members for select to authenticated
  using (household_id = (select private.my_household()));

create policy family on public.boxes for all to authenticated
  using (household_id = (select private.my_household()))
  with check (household_id = (select private.my_household()));
create policy family on public.items for all to authenticated
  using (household_id = (select private.my_household()))
  with check (household_id = (select private.my_household()));
create policy family on public.photos for all to authenticated
  using (household_id = (select private.my_household()))
  with check (household_id = (select private.my_household()));

-- Photo storage: files live at <household_id>/<filename> ----------------
insert into storage.buckets (id, name, public) values ('photos', 'photos', false);

create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select private.my_household())::text);
create policy photos_add on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select private.my_household())::text);
create policy photos_remove on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select private.my_household())::text);

-- Live updates
alter publication supabase_realtime add table public.boxes, public.items, public.photos, public.household_members;

-- Open first tag
alter table public.boxes add column open_first boolean not null default false;
grant update (open_first) on public.boxes to authenticated;
