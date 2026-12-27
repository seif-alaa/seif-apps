-- News for one person goes out in the order it happened. The server sends each person's messages one after the other.
CREATE OR REPLACE FUNCTION public.claim_deliveries(p_channel text, p_limit integer DEFAULT 20)
 RETURNS TABLE(id uuid, address text, locale text, notification jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.notification_deliveries d set status = 'skipped', finished_at = now() from public.notifications n
    where n.id = d.notification_id and d.channel = p_channel and d.status = 'pending' and d.next_attempt_at <= now() and n.read_at is not null;
  return query
  with taken as (select d.id from public.notification_deliveries d where d.channel = p_channel and d.status = 'pending' and d.next_attempt_at <= now() order by d.next_attempt_at limit p_limit for update skip locked),
  held as (update public.notification_deliveries d set attempts = d.attempts + 1, next_attempt_at = now() + interval '5 minutes' from taken where d.id = taken.id returning d.id, d.notification_id)
  select h.id, u.email::text, p.locale, app.notification_view(n, p.locale) from held h join public.notifications n on n.id = h.notification_id join public.profiles p on p.id = n.user_id join auth.users u on u.id = n.user_id order by n.created_at, n.id;
end $function$;
