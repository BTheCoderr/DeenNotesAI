begin;
create table public.ai_account_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  free_used integer not null default 0 check (free_used between 0 and 5),
  pending_id uuid,
  reserved_at timestamptz,
  paid boolean not null default false
);
create table public.ai_daily_attempts (
  day_utc date primary key,
  attempts integer not null check (attempts > 0)
);
alter table public.ai_account_usage enable row level security;
alter table public.ai_daily_attempts enable row level security;
revoke all on public.ai_account_usage, public.ai_daily_attempts from public, anon, authenticated;
grant insert on public.deen_notes to service_role;
grant select, insert, update on public.ai_account_usage, public.ai_daily_attempts to service_role;

-- The account lock and the conditional global increment are in one transaction.
create function public.reserve_ai_generation(p_user uuid, p_paid boolean, p_cap integer)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  usage_row public.ai_account_usage%rowtype;
  ticket uuid := gen_random_uuid();
  moment timestamptz;
begin
  if p_cap is null or p_cap <= 0 or p_paid is null then
    return jsonb_build_object('status','paused');
  end if;
  insert into public.ai_account_usage(user_id) values (p_user) on conflict do nothing;
  select * into strict usage_row from public.ai_account_usage where user_id = p_user for update;
  moment := clock_timestamp();
  if not p_paid and usage_row.free_used >= 5 then
    return jsonb_build_object('status','quota');
  end if;
  if usage_row.reserved_at > moment - interval '10 seconds'
     or (usage_row.pending_id is not null and usage_row.reserved_at > moment - interval '3 minutes') then
    return jsonb_build_object('status','busy');
  end if;
  insert into public.ai_daily_attempts as d(day_utc, attempts)
    values ((moment at time zone 'UTC')::date, 1)
    on conflict(day_utc) do update set attempts = d.attempts + 1 where d.attempts < p_cap;
  if not found then return jsonb_build_object('status','budget'); end if;
  update public.ai_account_usage set pending_id = ticket, reserved_at = moment, paid = p_paid
    where user_id = p_user;
  return jsonb_build_object('status','reserved','ticket',ticket);
end $$;

-- A null result releases the account slot but never refunds a provider attempt.
create function public.finish_ai_generation(p_user uuid, p_ticket uuid, p_result jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  used integer;
begin
  update public.ai_account_usage set pending_id = null,
    free_used = free_used + case when not paid and p_result is not null then 1 else 0 end
    where user_id = p_user and pending_id = p_ticket
    returning free_used into used;
  if not found then raise exception 'No matching generation reservation'; end if;
  if p_result is not null then
    insert into public.deen_notes (id, user_id, note_type, title, raw_input, summary, short_summary,
      main_reminder, key_reminders, action_steps, reflection_questions, dua_prompts,
      share_card_text, disclaimer, quran_refs)
    values (p_ticket, p_user, (p_result->>'note_type')::public.note_type, p_result->>'title',
      p_result->>'raw_input', p_result->>'summary', p_result->>'short_summary',
      p_result->>'main_reminder', p_result->'key_reminders', p_result->'action_steps',
      p_result->'reflection_questions', p_result->'dua_prompts', p_result->>'share_card_text',
      p_result->>'disclaimer', nullif(p_result->'quran_refs','null'::jsonb));
  end if;
  return jsonb_build_object('freeUsed',used);
end $$;
revoke all on function public.reserve_ai_generation(uuid,boolean,integer),
  public.finish_ai_generation(uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.reserve_ai_generation(uuid,boolean,integer),
  public.finish_ai_generation(uuid,uuid,jsonb) to service_role;
commit;
