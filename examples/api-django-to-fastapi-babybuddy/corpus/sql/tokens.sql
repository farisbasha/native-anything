select u.username, length(k.key) as key_length, k.key ~ '^[0-9a-f]{40}$' as hex_key from authtoken_token k join auth_user u on u.id = k.user_id
