alter table public.leads add column if not exists kind text not null default 'lead' check(kind in ('lead','requirement'));
alter table public.leads add column if not exists requirement jsonb check(requirement is null or jsonb_typeof(requirement)='object');
create index leads_inbox on public.leads(agency_id,kind,created_at desc);
-- Identify existing form-only records without moving actual property enquiries.
update public.leads set kind='requirement'
 where source='Website' and notes like E'CUSTOMER REQUIREMENT\n%' and cardinality(interests)=0;
-- Older versions merged multiple submissions for the same phone. Restore each saved
-- requirement block as its own record, taking amounts from the original stored message.
do $$
declare r record;parts text[];body text;payload jsonb;i integer;count_parts integer;
begin
 for r in select * from public.leads where kind='requirement' and notes like E'%\nCUSTOMER REQUIREMENT\n%' loop
  parts:=regexp_split_to_array(r.notes,E'\n(?=CUSTOMER REQUIREMENT\n)');count_parts:=cardinality(parts);
  for i in 1..count_parts loop
   body:=parts[i];
   payload:=to_jsonb(r)||jsonb_build_object(
    'notes',body,
    'budget',coalesce(nullif(split_part(split_part(body,E'\nBudget: ',2),E'\n',1),''),r.budget),
    'location',coalesce(nullif(split_part(split_part(body,E'\nLocation: ',2),E'\n',1),''),r.location),
    'bhk',left(coalesce(nullif(split_part(split_part(body,E'\nSize / BHK: ',2),E'\n',1),''),r.bhk),20),
    'purpose',case when body like E'%\nLooking to: Rent\n%' then 'rent' when body like E'%\nLooking to: Buy\n%' then 'sale' else r.purpose end,
    'type',case split_part(split_part(body,E'\nProperty: ',2),E'\n',1) when 'Flat' then 'apartment' when 'Bungalow' then 'villa' when 'Plot' then 'plot' when 'Commercial' then 'commercial' else r.type end
   );
   if i=count_parts then
    update public.leads set notes=body,budget=payload->>'budget',location=payload->>'location',bhk=payload->>'bhk',purpose=payload->>'purpose',type=payload->>'type' where agency_id=r.agency_id and id=r.id;
   else
    payload:=payload||jsonb_build_object('id',gen_random_uuid()::text);
    insert into public.leads select * from jsonb_populate_record(null::public.leads,payload);
   end if;
  end loop;
  insert into public.audit_events(agency_id,action,details) values(r.agency_id,'requirements.separated',jsonb_build_object('sourceLeadId',r.id,'records',count_parts));
 end loop;
end $$;
update public.agencies a set revision=revision+1 where exists(select 1 from public.leads l where l.agency_id=a.id and l.kind='requirement');
