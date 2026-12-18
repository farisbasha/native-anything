select name, slug, color, to_char(last_used at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US') as last_used from core_tag
