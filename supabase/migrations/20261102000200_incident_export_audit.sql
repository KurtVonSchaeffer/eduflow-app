-- Incident filters and CSV export (school gaps, section 2).
--
-- audit_log has no insert policy for API roles, so the export route records each export through
-- this security-definer function. Only an active admin of a school may call it; the entry is
-- always written for the caller's own school and as the caller.

create function public.audit_incident_export(filters jsonb, rows int)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid;
begin
  v_school := public.auth_school();
  if public.auth_role() is distinct from 'admin' or v_school is null then
    raise exception 'not authorized to export incidents' using errcode = '42501';
  end if;

  if audit_incident_export.filters is null
     or pg_catalog.jsonb_typeof(audit_incident_export.filters) <> 'object' then
    raise exception 'filters must be a JSON object' using errcode = '22023';
  end if;
  if pg_catalog.length(audit_incident_export.filters::text) > 2000 then
    raise exception 'filters are too long' using errcode = '22023';
  end if;
  if audit_incident_export.rows is null
     or audit_incident_export.rows < 0
     or audit_incident_export.rows > 10000 then
    raise exception 'rows must be between 0 and 10000' using errcode = '22023';
  end if;

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (
    v_school, auth.uid(), 'incidents.exported', 'incident', null,
    pg_catalog.jsonb_build_object('filters', audit_incident_export.filters, 'rows', audit_incident_export.rows));
end $$;

revoke execute on function public.audit_incident_export(jsonb, int) from public, anon, service_role;
grant execute on function public.audit_incident_export(jsonb, int) to authenticated;
