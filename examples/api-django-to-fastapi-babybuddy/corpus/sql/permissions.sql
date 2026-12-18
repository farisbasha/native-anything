select ct.app_label, ct.model, p.codename, p.name from auth_permission p join django_content_type ct on ct.id = p.content_type_id
