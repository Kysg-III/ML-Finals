-- =====================================================================
-- KYSG / DeskVision - Supabase setup
-- Run this ONCE in your NEW project:
--   Supabase Dashboard -> SQL Editor -> New query -> paste -> Run
-- Project: fkyuiwdeuowskxmlqgvj (separate from mlvercelwebsite)
-- Safe to re-run: it uses IF NOT EXISTS / DROP POLICY IF EXISTS.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. user_profiles  (one row per user, used by Account Settings)
-- ---------------------------------------------------------------------
create table if not exists public.user_profiles (
    id          uuid primary key references auth.users (id) on delete cascade,
    full_name   text,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. detection_history  (one row per saved detection)
-- ---------------------------------------------------------------------
create table if not exists public.detection_history (
    id                    uuid primary key default gen_random_uuid(),
    user_id               uuid not null default auth.uid()
                              references auth.users (id) on delete cascade,
    original_filename     text,
    image_path            text not null,
    model_name            text,
    confidence_threshold  numeric,
    object_count          integer not null default 0,
    class_counts          jsonb   not null default '{}'::jsonb,
    detections            jsonb   not null default '[]'::jsonb,
    image_width           integer,
    image_height          integer,
    inference_time_ms     numeric,
    created_at            timestamptz not null default now()
);

create index if not exists detection_history_user_created_idx
    on public.detection_history (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- 3. detection_feedback  (user reports about a detection)
-- ---------------------------------------------------------------------
create table if not exists public.detection_feedback (
    id              uuid primary key default gen_random_uuid(),
    detection_id    uuid not null
                        references public.detection_history (id) on delete cascade,
    user_id         uuid not null default auth.uid()
                        references auth.users (id) on delete cascade,
    feedback_type   text not null
                        check (feedback_type in ('incorrect_label', 'false_detection', 'missed_object')),
    reported_class  text,
    correct_class   text,
    description     text not null,
    status          text not null default 'Pending',
    created_at      timestamptz not null default now()
);

create index if not exists detection_feedback_user_created_idx
    on public.detection_feedback (user_id, created_at desc);
create index if not exists detection_feedback_detection_idx
    on public.detection_feedback (detection_id);

-- ---------------------------------------------------------------------
-- 4. Auto-create a profile row when someone registers
--    (register.html sends full_name as sign-up metadata)
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.user_profiles (id, full_name)
    values (new.id, new.raw_user_meta_data ->> 'full_name')
    on conflict (id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- Keep updated_at fresh on profile edits
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists user_profiles_touch on public.user_profiles;
create trigger user_profiles_touch
    before update on public.user_profiles
    for each row execute function public.touch_updated_at();

-- Back-fill profiles for any users that already exist
insert into public.user_profiles (id, full_name)
select u.id, u.raw_user_meta_data ->> 'full_name'
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 5. Row Level Security: each user only sees / changes their own rows.
--    (You, as project owner, still see everything in the Table Editor.)
-- ---------------------------------------------------------------------
alter table public.user_profiles      enable row level security;
alter table public.detection_history  enable row level security;
alter table public.detection_feedback enable row level security;

-- user_profiles
drop policy if exists "profiles_select_own" on public.user_profiles;
create policy "profiles_select_own" on public.user_profiles
    for select to authenticated using (id = auth.uid());

drop policy if exists "profiles_insert_own" on public.user_profiles;
create policy "profiles_insert_own" on public.user_profiles
    for insert to authenticated with check (id = auth.uid());

drop policy if exists "profiles_update_own" on public.user_profiles;
create policy "profiles_update_own" on public.user_profiles
    for update to authenticated
    using (id = auth.uid()) with check (id = auth.uid());

-- detection_history
drop policy if exists "history_select_own" on public.detection_history;
create policy "history_select_own" on public.detection_history
    for select to authenticated using (user_id = auth.uid());

drop policy if exists "history_insert_own" on public.detection_history;
create policy "history_insert_own" on public.detection_history
    for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "history_delete_own" on public.detection_history;
create policy "history_delete_own" on public.detection_history
    for delete to authenticated using (user_id = auth.uid());

-- detection_feedback
drop policy if exists "feedback_select_own" on public.detection_feedback;
create policy "feedback_select_own" on public.detection_feedback
    for select to authenticated using (user_id = auth.uid());

drop policy if exists "feedback_insert_own" on public.detection_feedback;
create policy "feedback_insert_own" on public.detection_feedback
    for insert to authenticated
    with check (
        user_id = auth.uid()
        and exists (
            select 1 from public.detection_history h
            where h.id = detection_id and h.user_id = auth.uid()
        )
    );

drop policy if exists "feedback_delete_own" on public.detection_feedback;
create policy "feedback_delete_own" on public.detection_feedback
    for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 6. Private storage bucket for the uploaded detection images
--    Files are stored as  <user_id>/<uuid>.<ext>
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('detection-images', 'detection-images', false)
on conflict (id) do nothing;

drop policy if exists "detection_images_select_own" on storage.objects;
create policy "detection_images_select_own" on storage.objects
    for select to authenticated
    using (bucket_id = 'detection-images'
           and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "detection_images_insert_own" on storage.objects;
create policy "detection_images_insert_own" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'detection-images'
                and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "detection_images_delete_own" on storage.objects;
create policy "detection_images_delete_own" on storage.objects
    for delete to authenticated
    using (bucket_id = 'detection-images'
           and (storage.foldername(name))[1] = auth.uid()::text);
