begin;
set local lock_timeout='250ms';
set local statement_timeout='8s';
create function platform_completion_investigation_private.sample_v1(p_at timestamptz) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare event public.daily_events; participant record; receipt sparks_economy_v2_private.receipts; ledger record;
 enabled_at timestamptz; checked integer:=0; invalid integer:=0; matched integer:=0;
 missing integer:=0; mismatched integer:=0; duplicate integer:=0; unverified integer:=0;
 awards integer:=0; limited boolean:=false; applicable boolean; sample jsonb; items jsonb:='[]'; item jsonb; problems jsonb; outcome text; entries jsonb;
begin
 if not exists(select 1 from platform_completion_private.settings where id and enabled)
  then return jsonb_build_object('status','disabled');end if;
 if not exists(select 1 from platform_completion_private.settings
  where id and contract_hash=platform_completion_private.contract_v1())
  then return jsonb_build_object('status','unsupported');end if;
 select * into event from public.daily_events where fires_at<=p_at order by fires_at desc,id desc limit 1;
 if not found then return jsonb_build_object('status','empty','observed_at',p_at);end if;
 select enabled_from into enabled_at from sparks_economy_v2_private.settings where singleton;
 applicable:=enabled_at is not null and enabled_at<=p_at and event.fires_at>=enabled_at;
 -- Uses the existing (daily_event_id,status,user_id) index. Includes malformed timestamps.
 for participant in select u.*,p.is_banned,p.is_demo_account from
  (select * from public.user_events where daily_event_id=event.id and status in ('completed','late')
   order by status,user_id limit 101) u left join public.profiles p on p.id=u.user_id
 loop
  if checked=100 then limited:=true;exit;end if;
  checked:=checked+1;
  problems:='[]';entries:='[]';receipt:=null;
  outcome:='unverified';
  if participant.completed_at is null or not isfinite(participant.completed_at)
   or participant.completed_at<event.fires_at or participant.completed_at>p_at+interval '30 seconds'
   then invalid:=invalid+1;problems:=problems||'"invalid_time"'::jsonb;end if;
  if applicable then
   select * into receipt from sparks_economy_v2_private.receipts
    where user_id=participant.user_id and kind='completion' and subject=participant.id;
   select count(*),min(delta) as amount,min(reason) as reason,
    coalesce(jsonb_agg(jsonb_build_object('id',id,'amount',delta,'reason',
     case when reason='challenge_complete' then 'challenge_complete' else 'other' end) order by id),'[]') as rows
    into ledger from (select id,delta,reason from public.spark_ledger where user_id=participant.user_id
      and ref_id='economy_v2:completion:'||participant.id::text limit 2) l;
   entries:=ledger.rows;
   if receipt.user_id is null then
    if participant.is_banned is true or participant.is_demo_account is true then unverified:=unverified+1;
    else missing:=missing+1;outcome:='missing_receipt';end if;
   elsif ledger.count>1 then duplicate:=duplicate+1;outcome:='duplicate';
   elsif ledger.count=0 then missing:=missing+1;outcome:='missing_ledger';
   elsif ledger.amount<>receipt.amount or ledger.reason<>'challenge_complete'
    or (participant.buy_in_at is not null and receipt.amount<>5)
    or (participant.buy_in_at is null and receipt.amount not in (10,13,17,20))
    then mismatched:=mismatched+1;outcome:='mismatch';
   else matched:=matched+1;awards:=awards+receipt.amount;outcome:='matched';end if;
  else unverified:=unverified+1;end if;
  if outcome not in('matched','unverified') then problems:=problems||to_jsonb(outcome);end if;
  item:=jsonb_build_object('participant_id',participant.id,'account_id',participant.user_id,
   'completed_at',case when isfinite(participant.completed_at) then participant.completed_at end,
   'outcome',outcome,'issues',problems,'receipt_amount',receipt.amount,
   'ledger_reference','economy_v2:completion:'||participant.id::text,'ledger',entries);
  items:=items||jsonb_build_array(item);
 end loop;
 sample:=jsonb_build_object('status','ready','observed_at',p_at,'event_id',event.id,
  'scheduled_at',event.fires_at,'policy',case when applicable then 'economy_v2' else 'not_covered' end,
  'checked',checked,'limited',limited,'invalid',invalid,'matched',matched,'missing',missing,
  'mismatched',mismatched,'duplicate',duplicate,'unverified',unverified,'sparks',awards,'records',items);
 return sample;
end$$;

create or replace function platform_completion_private.read_v1(p_at timestamptz) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if exists(select 1 from platform_completion_investigation_private.settings where id and enabled)
  and exists(select 1 from employee_health_snapshot_private.settings where id and enabled and project_ref='ohrcupagdoilkwhecict')
 then return platform_completion_investigation_private.sample_v1(p_at);end if;
 return platform_completion_investigation_private.baseline_v1(p_at);
end$$;
update platform_completion_investigation_private.settings
 set installed_read=pg_get_functiondef('platform_completion_private.read_v1(timestamptz)'::regprocedure);
revoke all on all functions in schema platform_completion_investigation_private from public,anon,authenticated,service_role;
revoke all on function platform_completion_private.read_v1(timestamptz) from public,anon,authenticated,service_role;
commit;
