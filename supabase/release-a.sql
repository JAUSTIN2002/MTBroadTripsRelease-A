-- =====================================================================
-- Release A: ride creation, commit / uncommit, invitations, reset demo
-- Safe to run more than once. Existing rows are kept.
-- =====================================================================

-- 1. New columns on "Rides" -------------------------------------------
-- The existing text columns (month, dayOfWeek, time, timeZone) stay and
-- keep being filled, so the table is still easy to read in Supabase.
alter table public."Rides"
  add column if not exists "rideStart"     timestamptz,                        -- exact start moment
  add column if not exists "timeZoneName"  text not null default 'America/New_York',
  add column if not exists "dayOfMonth"    smallint,
  add column if not exists "year"          smallint,
  add column if not exists "organizer"     text references public."Riders"("RiderCode"),
  add column if not exists "isPublic"      boolean not null default true,      -- "public ride" toggle
  add column if not exists "invitedRiders" text[]  not null default '{}',      -- riders picked in step 2
  add column if not exists "isPreset"      boolean not null default false,     -- rides nobody made
  add column if not exists "createdAt"     timestamptz not null default now(),
  add column if not exists "rideName"      text;                               -- three picked words (step 4)

alter table public."Rides" alter column "RidersCommited" set default '{}';

-- Difficulty shown on trail cards ("Easy", "Moderate", "Difficult")
alter table public.trails add column if not exists "Difficulty" text;

-- 2. Give the four preset rides real dates ------------------------------
-- Each keeps its month, weekday and time; the first matching day in 2027.
update public."Rides" set "isPreset" = true,
  "rideStart" = coalesce("rideStart", case "rideUniqueAlphaNumericID"
    when 'Ride1000000001' then timestamp '2027-03-05 17:00' at time zone 'America/New_York'
    when 'Ride1000000002' then timestamp '2027-10-02 09:00' at time zone 'America/New_York'
    when 'Ride1000000003' then timestamp '2027-01-06 15:00' at time zone 'America/New_York'
    when 'Ride1000000004' then timestamp '2027-02-04 16:00' at time zone 'America/New_York'
  end)
where "rideUniqueAlphaNumericID" in ('Ride1000000001','Ride1000000002','Ride1000000003','Ride1000000004');

update public."Rides" set
  "dayOfMonth" = extract(day  from "rideStart" at time zone "timeZoneName"),
  "year"       = extract(year from "rideStart" at time zone "timeZoneName")
where "rideStart" is not null and "dayOfMonth" is null;

-- 3. Helper: short time-zone label --------------------------------------
create or replace function public.tz_label(tz text) returns text
language sql immutable as $$
  select case tz
    when 'America/New_York'    then 'ET'
    when 'America/Chicago'     then 'CT'
    when 'America/Denver'      then 'MT'
    when 'America/Phoenix'     then 'MST'
    when 'America/Los_Angeles' then 'PT'
    when 'America/Anchorage'   then 'AKT'
    else tz end $$;

-- 4. Create a ride (flow 01-B, final step) --------------------------------
-- Checks the details, makes a unique 10-character ride code, saves the ride.
-- The organizer is committed to their own ride.
drop function if exists public.create_ride(text, text, timestamptz, text, boolean, text[]);
create or replace function public.create_ride(
  p_trail text, p_organizer text, p_start timestamptz, p_time_zone text,
  p_is_public boolean, p_invited text[], p_name text
) returns public."Rides"
language plpgsql security definer set search_path = public as $$
declare
  v_code text; v_local timestamp; v_row public."Rides";
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if not exists (select 1 from trails where "TrailUniqueAlphaNumericID" = p_trail) then
    raise exception 'Unknown trail';
  end if;
  if not exists (select 1 from "Riders" where "RiderCode" = p_organizer) then
    raise exception 'Unknown rider';
  end if;
  if p_start is null or p_start < now() then
    raise exception 'The ride must start in the future';
  end if;
  p_name := nullif(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), '');
  if p_name is null or length(p_name) > 80 then
    raise exception 'The ride needs a name';
  end if;
  if p_time_zone not in ('America/New_York','America/Chicago','America/Denver',
                         'America/Phoenix','America/Los_Angeles','America/Anchorage') then
    raise exception 'Unsupported time zone';
  end if;
  p_invited := coalesce(array(select distinct r from unnest(p_invited) r
                              where r <> p_organizer
                                and exists (select 1 from "Riders" where "RiderCode" = r)), '{}');
  loop
    select string_agg(substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1), '')
      into v_code from generate_series(1, 10);
    exit when not exists (select 1 from "Rides" where "rideUniqueAlphaNumericID" = v_code);
  end loop;
  v_local := p_start at time zone p_time_zone;
  insert into "Rides" ("rideUniqueAlphaNumericID", "rideName", "Trail", "month", "dayOfWeek", "time",
      "timeZone", "timeZoneName", "rideStart", "dayOfMonth", "year", "organizer",
      "isPublic", "invitedRiders", "RidersCommited", "isPreset")
  values (v_code, p_name, p_trail, to_char(v_local, 'Mon'), to_char(v_local, 'Dy'),
      to_char(v_local, 'FMHH12:MI AM'), tz_label(p_time_zone), p_time_zone, p_start,
      extract(day from v_local), extract(year from v_local), p_organizer,
      coalesce(p_is_public, true), p_invited, array[p_organizer], false)
  returning * into v_row;
  return v_row;
end $$;

-- 5. Commit (flow 03-A) and uncommit (flow 03-B) -------------------------
-- Done inside the database so two phones tapping at once can't overwrite
-- each other.
create or replace function public.commit_ride(p_ride text, p_rider text)
returns text[] language plpgsql security definer set search_path = public as $$
declare v text[];
begin
  if not exists (select 1 from "Riders" where "RiderCode" = p_rider) then
    raise exception 'Unknown rider';
  end if;
  update "Rides" set "RidersCommited" = array_append("RidersCommited", p_rider)
   where "rideUniqueAlphaNumericID" = p_ride
     and not (p_rider = any("RidersCommited"))
     and ("isPublic" or p_rider = any("invitedRiders") or p_rider = "organizer");
  select "RidersCommited" into v from "Rides" where "rideUniqueAlphaNumericID" = p_ride;
  if v is null then raise exception 'Unknown ride'; end if;
  return v;
end $$;

create or replace function public.uncommit_ride(p_ride text, p_rider text)
returns text[] language plpgsql security definer set search_path = public as $$
declare v text[];
begin
  update "Rides" set "RidersCommited" = array_remove("RidersCommited", p_rider)
   where "rideUniqueAlphaNumericID" = p_ride
  returning "RidersCommited" into v;
  if v is null then raise exception 'Unknown ride'; end if;
  return v;
end $$;

-- 6. Reset the demo -------------------------------------------------------
-- Deletes rides made in the app and empties the preset rides' commitments.
create or replace function public.reset_demo()
returns void language sql security definer set search_path = public as $$
  delete from "Rides" where not "isPreset";
  update "Rides" set "RidersCommited" = '{}' where "isPreset";
$$;

revoke all on function public.create_ride(text,text,timestamptz,text,boolean,text[],text) from public;
revoke all on function public.commit_ride(text,text)   from public;
revoke all on function public.uncommit_ride(text,text) from public;
revoke all on function public.reset_demo()             from public;
grant execute on function public.create_ride(text,text,timestamptz,text,boolean,text[],text) to anon, authenticated;
grant execute on function public.commit_ride(text,text)   to anon, authenticated;
grant execute on function public.uncommit_ride(text,text) to anon, authenticated;
grant execute on function public.reset_demo()             to anon, authenticated;

-- 7. Let the app read riders, trails and ride naming words ----------------------------------
-- (Row-level security is on for both tables but nothing could read them.)
-- Rides already has "Public read access". Writes only go through the
-- functions above, so no insert/update/delete policies are added.
drop policy if exists "Public read access" on public."Riders";
create policy "Public read access" on public."Riders" for select to anon, authenticated using (true);
drop policy if exists "Public read access" on public.trails;
create policy "Public read access" on public.trails for select to anon, authenticated using (true);
drop policy if exists "Public read access" on public."ride naming words";
create policy "Public read access" on public."ride naming words" for select to anon, authenticated using (true);

-- 8. Live updates between phones -----------------------------------------
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'Rides') then
    execute 'alter publication supabase_realtime add table public."Rides"';
  end if;
end $$;
