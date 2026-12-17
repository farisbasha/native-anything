select x.id, (select slug from core_child c where c.id = x.child_id) as child, x."date"::text as date, x."bmi" as "bmi", x."notes" as "notes" from core_bmi x
