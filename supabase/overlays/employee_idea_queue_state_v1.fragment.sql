-- Inserted only after the authorized employee dispatch by the exact-definition
-- builder. Decision filters/cursors stay unchanged; no member function is replaced.
 if p_name='get_admin_editorial_page_v1' and p_args->>'p_kind'='suggestions' then
  if jsonb_typeof(result->'items') is distinct from 'array' or jsonb_array_length(result->'items')>50 then
   raise exception 'Unexpected employee idea state page';end if;
  result:=jsonb_set(result,'{items}',(select coalesce(jsonb_agg(
   e.value||jsonb_build_object('review_state',case
    when e.value->>'status'='pending' and o.assigned_to is not null then 'in_progress'
    else e.value->>'status' end) order by e.ordinality),'[]'::jsonb)
   from jsonb_array_elements(result->'items') with ordinality e(value,ordinality)
   left join staff_workflow_private.ownership o on o.kind='suggestion' and o.case_id=(e.value->>'id')::uuid));
 end if;
