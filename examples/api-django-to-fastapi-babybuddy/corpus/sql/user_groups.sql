select u.username, g.name as "group" from auth_user_groups ug join auth_user u on u.id = ug.user_id join auth_group g on g.id = ug.group_id
