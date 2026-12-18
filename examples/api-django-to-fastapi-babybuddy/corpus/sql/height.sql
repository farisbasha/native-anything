select x.id, (select slug from core_child c where c.id = x.child_id) as child, x."date"::text as date, x."height" as "height", x."notes" as "notes" from core_height x
