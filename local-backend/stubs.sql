-- Minimal stand-ins for the parts of Supabase the migrations rely on.
-- Local development and tests only. Never run this against a real Supabase project.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated;
-- Supabase grants broadly by default; mirror that so our explicit revokes are really tested.
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;

create schema auth; grant usage on schema auth to anon, authenticated;
create table auth.users (
  id uuid primary key default gen_random_uuid(), email text unique not null, password_hash text,
  raw_user_meta_data jsonb not null default '{}', created_at timestamptz not null default now());
create table auth.refresh_tokens (token text primary key, user_id uuid references auth.users on delete cascade);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid $$;

create schema storage; grant usage on schema storage to anon, authenticated;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, mime text, body text, unique (bucket_id, name));
alter table storage.objects enable row level security;
grant select, insert, update, delete on storage.objects to authenticated;
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;

create schema realtime; grant usage on schema realtime to anon, authenticated;
create table realtime.messages (id uuid default gen_random_uuid(), topic text, extension text, event text, payload jsonb, private boolean, inserted_at timestamptz default now());
alter table realtime.messages enable row level security;
grant select, insert on realtime.messages to authenticated;
create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '') $$;
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql security definer as $$
  select pg_notify('realtime', jsonb_build_object('topic', topic, 'event', event, 'payload', payload)::text) $$;
