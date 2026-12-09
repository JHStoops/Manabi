-- Up Migration
-- #357: attribution and credit URLs are rendered as links, so the API now accepts only http(s)
-- URLs there. Rows stored before that rule could hold another scheme (a `javascript:` URL from a
-- hostile content pack), which would now fail response validation. This removes such URLs and
-- keeps everything else:
-- - stories.url (the optional About page credit link) becomes null;
-- - in sentences.attribution, and in the sentence credits copied into saved lesson and review
--   session state, the `url` of the sentence or translation part becomes null (the credit is
--   then shown without a link). Every other attribution field is left as it was.
-- Content and session rows only; no progress table is touched. Running it again changes nothing.
-- NFR-52: forward-only. This file has no Down Migration section on purpose.

UPDATE stories SET url = NULL WHERE url !~ '^[Hh][Tt][Tt][Pp][Ss]?://';

-- Walks a JSON value; in every object under an `attribution` key, a `sentence` or `translation`
-- part whose `url` is not http(s) gets a null url. A session-scoped helper, dropped below.
CREATE OR REPLACE FUNCTION pg_temp.manabi_0026_safe_urls(j jsonb, in_attribution boolean)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  result jsonb;
  k text;
  v jsonb;
BEGIN
  IF jsonb_typeof(j) = 'array' THEN
    SELECT coalesce(jsonb_agg(pg_temp.manabi_0026_safe_urls(e, false) ORDER BY n), '[]'::jsonb)
      INTO result
      FROM jsonb_array_elements(j) WITH ORDINALITY AS t(e, n);
    RETURN result;
  ELSIF jsonb_typeof(j) = 'object' THEN
    result := '{}'::jsonb;
    FOR k, v IN SELECT key, value FROM jsonb_each(j) LOOP
      IF in_attribution AND k IN ('sentence', 'translation')
         AND jsonb_typeof(v) = 'object' AND jsonb_typeof(v -> 'url') = 'string'
         AND (v ->> 'url') !~ '^[Hh][Tt][Tt][Pp][Ss]?://' THEN
        v := jsonb_set(v, '{url}', 'null'::jsonb);
      ELSE
        v := pg_temp.manabi_0026_safe_urls(v, k = 'attribution');
      END IF;
      result := result || jsonb_build_object(k, v);
    END LOOP;
    RETURN result;
  END IF;
  RETURN j;
END
$$;

UPDATE sentences
   SET attribution = pg_temp.manabi_0026_safe_urls(attribution, true)
 WHERE attribution IS NOT NULL
   AND attribution IS DISTINCT FROM pg_temp.manabi_0026_safe_urls(attribution, true);

UPDATE lesson_sessions
   SET state = pg_temp.manabi_0026_safe_urls(state, false)
 WHERE state::text LIKE '%"attribution"%'
   AND state IS DISTINCT FROM pg_temp.manabi_0026_safe_urls(state, false);

UPDATE review_sessions
   SET state = pg_temp.manabi_0026_safe_urls(state, false)
 WHERE state::text LIKE '%"attribution"%'
   AND state IS DISTINCT FROM pg_temp.manabi_0026_safe_urls(state, false);

DROP FUNCTION pg_temp.manabi_0026_safe_urls(jsonb, boolean);
