-- Apply once to a new Supabase project. No resets or destructive operations.
begin;
create table public.profiles (
 id uuid primary key default gen_random_uuid(), user_id uuid not null unique references auth.users(id) on delete restrict,
 name text not null check(length(name) between 1 and 200), username text not null unique check(username ~ '^[a-z0-9_]{3,30}$'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.user_settings (
 id uuid primary key default gen_random_uuid(), user_id uuid not null unique references auth.users(id) on delete restrict,
 business_name text not null default '', default_currency text not null default 'USD' check(default_currency in ('USD','INR','GBP','EUR','AED')),
 default_price numeric(12,2) not null default 50 check(default_price >= 0), theme text not null default 'System' check(theme in ('System','Light','Dark')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.clients (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete restrict,
 name text not null check(length(name) between 1 and 200), company text not null default '', email text not null default '', phone text not null default '', country text not null default '',
 default_price numeric(12,2) not null default 50 check(default_price >= 0), currency text not null default 'USD' check(currency in ('USD','INR','GBP','EUR','AED')),
 status text not null default 'Active' check(status in ('Active','Trial','Paused','Completed')), notes text not null default '', archived_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(id,user_id)
);
create table public.projects (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete restrict,
 client_id uuid not null, name text not null check(length(name) between 1 and 200), video_title text not null check(length(video_title) between 1 and 200), thumbnail_text text not null default '',
 deadline date, price numeric(12,2) not null default 50 check(price >= 0), currency text not null default 'USD' check(currency in ('USD','INR','GBP','EUR','AED')),
 status text not null default 'Idea' check(status in ('Idea','Designing','Sent','Revision','Approved','Completed')), priority text not null default 'Normal' check(priority in ('Normal','High')),
 drive_link text not null default '' check(drive_link = '' or drive_link ~ '^https?://'), notes text not null default '', completed_at timestamptz, archived_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(id,user_id), unique(id,client_id,user_id),
 foreign key(client_id,user_id) references public.clients(id,user_id) on delete restrict
);
create table public.thumbnail_versions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete restrict,
 project_id uuid not null, version_number integer not null check(version_number > 0), image_path text not null,
 notes text not null default '', status text not null default 'Working' check(status in ('Working','Sent','Selected','Rejected','Final')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(project_id,version_number), unique(id,project_id,user_id),
 foreign key(project_id,user_id) references public.projects(id,user_id) on delete restrict,
 check(split_part(image_path,'/',1) = user_id::text and split_part(image_path,'/',2) = project_id::text)
);
create unique index one_final_per_project on public.thumbnail_versions(project_id) where status = 'Final';
create table public.revisions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete restrict,
 project_id uuid not null, version_id uuid, revision_number integer not null check(revision_number > 0), feedback text not null check(length(feedback) between 1 and 10000), due_date date,
 status text not null default 'Requested' check(status in ('Requested','Working','Sent','Approved')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(project_id,revision_number),
 foreign key(project_id,user_id) references public.projects(id,user_id) on delete restrict,
 foreign key(version_id,project_id,user_id) references public.thumbnail_versions(id,project_id,user_id) on delete restrict
);
create table public.payments (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete restrict,
 client_id uuid not null, project_id uuid not null, amount numeric(12,2) not null check(amount >= 0), currency text not null check(currency in ('USD','INR','GBP','EUR','AED')),
 status text not null default 'Pending' check(status in ('Pending','Paid','Overdue')), payment_method text not null default '', due_date date, paid_date date, notes text not null default '', archived_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(status <> 'Paid' or paid_date is not null),
 foreign key(client_id,user_id) references public.clients(id,user_id) on delete restrict,
 foreign key(project_id,client_id,user_id) references public.projects(id,client_id,user_id) on delete restrict
);
create function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create function public.track_completion() returns trigger language plpgsql set search_path = '' as $$
begin
 if new.status = 'Completed' then
  if TG_OP = 'INSERT' then new.completed_at = now();
  elsif old.status <> 'Completed' then new.completed_at = now();
  else new.completed_at = old.completed_at; end if;
 else new.completed_at = null; end if;
 return new;
end $$;
create trigger track_completion before insert or update on public.projects for each row execute function public.track_completion();
-- Lock the parent before allocating a sequence, so concurrent uploads cannot collide.
create function public.number_project_entry() returns trigger language plpgsql set search_path = '' as $$
begin
 perform id from public.projects where id=new.project_id and user_id=new.user_id for update;
 if not found then raise exception 'Project unavailable'; end if;
 if TG_TABLE_NAME = 'thumbnail_versions' then
  select coalesce(max(version_number),0)+1 into new.version_number from public.thumbnail_versions where project_id=new.project_id;
 else
  select coalesce(max(revision_number),0)+1 into new.revision_number from public.revisions where project_id=new.project_id;
 end if;
 return new;
end $$;
create trigger number_version before insert on public.thumbnail_versions for each row execute function public.number_project_entry();
create trigger number_revision before insert on public.revisions for each row execute function public.number_project_entry();
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 insert into public.profiles(user_id,name,username) values(new.id,trim(new.raw_user_meta_data->>'name'),lower(trim(new.raw_user_meta_data->>'username')));
 insert into public.user_settings(user_id) values(new.id);
 return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
-- No anonymous profile/email lookup. Only the server's service role can resolve a username.
create function public.login_email(login_username text) returns text language sql stable security definer set search_path = '' as $$
 select u.email::text from auth.users u join public.profiles p on p.user_id=u.id where p.username=lower(trim(login_username)) limit 1;
$$;
revoke all on function public.login_email(text) from public, anon, authenticated;
grant execute on function public.login_email(text) to service_role;
-- Invoker privileges keep RLS effective. Parent lock makes final selection atomic.
create function public.select_final(target_id uuid) returns void language plpgsql security invoker set search_path = '' as $$
declare pid uuid;
begin
 select project_id into pid from public.thumbnail_versions where id=target_id and user_id=auth.uid();
 if pid is null then raise exception 'Version unavailable'; end if;
 perform id from public.projects where id=pid and user_id=auth.uid() for update;
 update public.thumbnail_versions set status='Selected' where project_id=pid and status='Final';
 update public.thumbnail_versions set status='Final' where id=target_id;
end $$;
revoke all on function public.select_final(uuid) from public, anon;
grant execute on function public.select_final(uuid) to authenticated;
do $$ declare tab text; begin
 foreach tab in array array['profiles','user_settings','clients','projects','thumbnail_versions','revisions','payments'] loop
  execute format('alter table public.%I enable row level security',tab);
  execute format('create policy owner_select on public.%I for select to authenticated using (user_id = (select auth.uid()))',tab);
  execute format('create policy owner_insert on public.%I for insert to authenticated with check (user_id = (select auth.uid()))',tab);
  execute format('create policy owner_update on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',tab);
  execute format('revoke all on public.%I from anon, authenticated',tab);
  execute format('grant select, insert, update on public.%I to authenticated',tab);
  execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()',tab);
  execute format('create index on public.%I(user_id,created_at desc)',tab);
 end loop;
end $$;
-- Profiles/settings can only be created by the signup trigger.
revoke insert on public.profiles, public.user_settings from authenticated;
create index projects_deadline on public.projects(user_id,deadline) where archived_at is null;
create index payments_due on public.payments(user_id,due_date) where status <> 'Paid';
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('thumbnails','thumbnails',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy thumbnail_owner_read on storage.objects for select to authenticated using(bucket_id='thumbnails' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy thumbnail_owner_insert on storage.objects for insert to authenticated with check(
 bucket_id='thumbnails' and (storage.foldername(name))[1]=(select auth.uid())::text
 and exists(select 1 from public.projects p where p.id::text=(storage.foldername(objects.name))[2] and p.user_id=(select auth.uid()))
);
-- Only unreferenced uploads can be removed (for failed-upload cleanup).
create policy thumbnail_cleanup on storage.objects for delete to authenticated using(
 bucket_id='thumbnails' and (storage.foldername(name))[1]=(select auth.uid())::text
 and not exists(select 1 from public.thumbnail_versions v where v.image_path=objects.name)
);
commit;
