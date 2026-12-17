select slug, first_name, last_name, birth_date::text as birth_date, birth_time::text as birth_time, due_date::text as due_date, coalesce(picture, '') as picture from core_child
