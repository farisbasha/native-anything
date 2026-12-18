select x.id, (select slug from core_child c where c.id = x.child_id) as child, x."date"::text as date, x."weight" as "weight", x."notes" as "notes" from core_weight x
