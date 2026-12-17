select t.name as tag, ct.model, g.object_id from core_tagged g join core_tag t on t.id = g.tag_id join django_content_type ct on ct.id = g.content_type_id
