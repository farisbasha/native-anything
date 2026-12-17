-- Fixture rows applied to both sides after the schema exists (rig.sh reset). Hand-written, deterministic.
-- Every user's password is password123 (bcrypt cost 10, Devise pepper of the original).

insert into users (id,login,name,email,email_md5,state,encrypted_password,confirmed_at,created_at,updated_at) values (1,'admin','Admin','admin@admin.com','64e1b8d34f425d19e1ee2ea7236d3028',99,'$2y$10$EHpcYz/yuUngFtY5jSRdtusUEIr1updKjGC8Sy6LpWu5LEosqkhPC','2026-12-01 10:00:00','2026-12-01 10:00:00','2026-12-01 10:00:00');
insert into users (id,login,name,email,email_md5,state,encrypted_password,confirmed_at,created_at,updated_at,location,company,github,twitter,website,tagline,topics_count,replies_count,followers_count) values (2,'alice','Alice A','alice@example.test','2960a687c8031d3d105b67802b5e130e',1,'$2y$10$EHpcYz/yuUngFtY5jSRdtusUEIr1updKjGC8Sy6LpWu5LEosqkhPC','2026-12-01 10:00:00','2026-12-01 10:00:00','2026-12-01 10:00:00','Shanghai','Acme','alice-gh','alice_t','alice.example','Rubyist',3,1,1);
insert into users (id,login,name,email,email_md5,state,encrypted_password,confirmed_at,created_at,updated_at,email_public,topics_count,replies_count,following_count) values (3,'bob','Bob','bob@example.test','94dbbb40db96c96463c3e6402e50a40c',1,'$2y$10$EHpcYz/yuUngFtY5jSRdtusUEIr1updKjGC8Sy6LpWu5LEosqkhPC','2026-12-01 10:00:00','2026-12-01 10:00:00','2026-12-01 10:00:00',true,2,2,1);
insert into users (id,login,name,email,email_md5,state,encrypted_password,confirmed_at,created_at,updated_at,topics_count,replies_count) values (4,'carol','Carol','carol@example.test','b1592619e18dcca0283ea1e78bf626c4',3,'$2y$10$EHpcYz/yuUngFtY5jSRdtusUEIr1updKjGC8Sy6LpWu5LEosqkhPC','2026-12-01 10:00:00','2026-12-01 10:00:00','2026-12-01 10:00:00',1,1);
insert into users (id,login,name,email,email_md5,state,encrypted_password,confirmed_at,created_at,updated_at,topics_count) values (5,'dave',NULL,'dave@example.test','858a7476b348b87420b2b0ca2e2c8972',2,'$2y$10$EHpcYz/yuUngFtY5jSRdtusUEIr1updKjGC8Sy6LpWu5LEosqkhPC','2026-12-01 10:00:00','2026-12-01 10:00:00','2026-12-01 10:00:00',1);
insert into users (id,login,name,email,email_md5,state,encrypted_password,confirmed_at,created_at,updated_at,topics_count) values (6,'erin','Erin','erin@example.test','84621351bc960ebe87c430cff524440d',90,'$2y$10$EHpcYz/yuUngFtY5jSRdtusUEIr1updKjGC8Sy6LpWu5LEosqkhPC','2026-12-01 10:00:00','2026-12-01 10:00:00','2026-12-01 10:00:00',1);
insert into users (id,login,name,email,email_md5,state,encrypted_password,confirmed_at,created_at,updated_at) values (7,'frank','Frank','frank@example.test','4aeea37048f7144e9af523ea75b1f5cd',-1,'$2y$10$EHpcYz/yuUngFtY5jSRdtusUEIr1updKjGC8Sy6LpWu5LEosqkhPC','2026-12-01 10:00:00','2026-12-01 10:00:00','2026-12-01 10:00:00');

insert into nodes (id,name,summary,sort,topics_count,created_at,updated_at) values
 (1,'Ruby','Ruby language questions',3,4,'2026-12-01 10:00:00','2026-12-01 10:00:00'),
 (2,'Rails','Rails framework',2,2,'2026-12-01 10:00:00','2026-12-01 10:00:00'),
 (3,'Jobs','Hiring and looking for work',1,2,'2026-12-01 10:00:00','2026-12-01 10:00:00');

insert into oauth_applications (id,name,uid,secret,redirect_uri,scopes,created_at,updated_at,owner_id,owner_type,level,confidential) values
 (1,'rwa client','rwa-client-id','rwa-client-secret','urn:ietf:wg:oauth:2.0:oob','','2026-12-01 10:00:00','2026-12-01 10:00:00',1,'User',0,true);

insert into oauth_access_tokens (id,resource_owner_id,application_id,token,refresh_token,expires_in,revoked_at,created_at,scopes) values
 (1,2,1,'seed-token-alice','seed-refresh-alice',86400,NULL,now(),'all'),
 (2,3,1,'seed-token-expired','seed-refresh-expired',86400,NULL,now() - interval '3 days','all'),
 (3,3,1,'seed-token-revoked','seed-refresh-revoked',86400,now(),now(),'all');

insert into topics (id,user_id,node_id,title,body,grade,lock_node,closed_at,deleted_at,who_deleted,likes_count,replies_count,last_active_mark,suggested_at,last_reply_id,last_reply_user_id,last_reply_user_login,replied_at,created_at,updated_at) values
 (1,2,1,'Welcome to the forum','Hello **world**.',0,false,NULL,NULL,NULL,0,2,1000,NULL,2,4,'carol','2026-12-01 12:00:00','2026-12-01 10:01:00','2026-12-01 10:01:00'),
 (2,3,2,'How do I deploy?','Use Capistrano or Kamal.',1,false,NULL,NULL,NULL,0,0,1010,'2026-12-01 11:00:00',NULL,NULL,NULL,NULL,'2026-12-01 10:02:00','2026-12-01 10:02:00'),
 (3,2,1,'Closed discussion','This one is closed.',0,false,'2026-12-02 10:00:00',NULL,NULL,0,0,1020,NULL,NULL,NULL,NULL,NULL,'2026-12-01 10:03:00','2026-12-01 10:03:00'),
 (4,3,3,'Banned spam','Buy things now.',-1,false,NULL,NULL,NULL,0,0,1030,NULL,NULL,NULL,NULL,NULL,'2026-12-01 10:04:00','2026-12-01 10:04:00'),
 (5,4,2,'Deleted topic','Gone.',0,false,NULL,'2026-12-03 10:00:00','carol',0,0,1040,NULL,NULL,NULL,NULL,NULL,'2026-12-01 10:05:00','2026-12-01 10:05:00'),
 (6,6,1,'Popular topic','Everyone likes this one.',0,true,NULL,NULL,NULL,6,2,1050,NULL,5,3,'bob','2026-12-01 12:00:00','2026-12-01 10:06:00','2026-12-01 10:06:00'),
 (7,2,3,'A topic without replies','Nobody answered yet.',0,false,NULL,NULL,NULL,0,0,1060,NULL,NULL,NULL,NULL,NULL,'2026-12-01 10:07:00','2026-12-01 10:07:00'),
 (8,5,1,'Posted before the block','Written by a user who is blocked later.',0,false,NULL,NULL,NULL,0,0,1070,NULL,NULL,NULL,NULL,NULL,'2026-12-01 10:08:00','2026-12-01 10:08:00');

insert into replies (id,user_id,topic_id,body,state,likes_count,mentioned_user_ids,deleted_at,action,created_at,updated_at) values
 (1,3,1,'First reply',1,1,'{}',NULL,NULL,'2026-12-01 11:00:00','2026-12-01 11:00:00'),
 (2,4,1,'Second reply, thanks @alice',1,0,'{2}',NULL,NULL,'2026-12-01 12:00:00','2026-12-01 12:00:00'),
 (3,2,3,'',1,0,'{}',NULL,'close','2026-12-02 10:00:00','2026-12-02 10:00:00'),
 (4,2,6,'Deleted reply',1,0,'{}','2026-12-02 12:00:00',NULL,'2026-12-02 11:00:00','2026-12-02 12:00:00'),
 (5,3,6,'Agreed',1,0,'{}',NULL,NULL,'2026-12-02 13:00:00','2026-12-02 13:00:00');

insert into actions (id,action_type,action_option,target_type,target_id,user_type,user_id,created_at,updated_at) values
 (1,'like',NULL,'Topic',6,'User',3,'2026-12-01 10:00:00','2026-12-01 10:00:00'),
 (2,'like',NULL,'Reply',1,'User',2,'2026-12-01 10:00:00','2026-12-01 10:00:00'),
 (3,'follow',NULL,'User',2,'User',3,'2026-12-01 10:00:00','2026-12-01 10:00:00'),
 (4,'follow',NULL,'Topic',1,'User',2,'2026-12-01 10:00:00','2026-12-01 10:00:00'),
 (5,'favorite',NULL,'Topic',1,'User',3,'2026-12-01 10:00:00','2026-12-01 10:00:00'),
 (6,'block',NULL,'User',5,'User',2,'2026-12-01 10:00:00','2026-12-01 10:00:00');

insert into notifications (id,user_id,actor_id,notify_type,target_type,target_id,second_target_type,second_target_id,read_at,created_at,updated_at) values
 (1,2,3,'topic_reply','Reply',1,'Topic',1,NULL,'2026-12-01 11:00:00','2026-12-01 11:00:00'),
 (2,2,4,'mention','Reply',2,'Topic',1,NULL,'2026-12-01 12:00:00','2026-12-01 12:00:00'),
 (3,2,3,'follow',NULL,NULL,NULL,NULL,'2026-12-01 13:00:00','2026-12-01 12:30:00','2026-12-01 13:00:00'),
 (4,2,6,'node_changed','Topic',1,'Node',2,NULL,'2026-12-01 14:00:00','2026-12-01 14:00:00'),
 (5,3,2,'topic','Topic',2,NULL,NULL,NULL,'2026-12-01 15:00:00','2026-12-01 15:00:00'),
 (6,2,6,'mention','Topic',6,NULL,NULL,NULL,'2026-12-01 16:00:00','2026-12-01 16:00:00');

insert into devices (id,platform,user_id,token,last_actived_at,created_at,updated_at) values
 (1,0,2,'seeded-device-token','2026-12-01 10:00:00','2026-12-01 10:00:00','2026-12-01 10:00:00');

insert into counters (countable_type,countable_id,key,value,created_at,updated_at) values
 ('User',2,'yearly_replies_count',40,'2026-12-01 10:00:00','2026-12-01 10:00:00'),
 ('User',3,'yearly_replies_count',90,'2026-12-01 10:00:00','2026-12-01 10:00:00'),
 ('User',4,'yearly_replies_count',89,'2026-12-01 10:00:00','2026-12-01 10:00:00'),
 ('User',6,'yearly_replies_count',5,'2026-12-01 10:00:00','2026-12-01 10:00:00'),
 ('User',2,'monthly_replies_count',4,'2026-12-01 10:00:00','2026-12-01 10:00:00');


select setval(pg_get_serial_sequence('users','id'), (select max(id) from users));
select setval(pg_get_serial_sequence('nodes','id'), (select max(id) from nodes));
select setval(pg_get_serial_sequence('topics','id'), (select max(id) from topics));
select setval(pg_get_serial_sequence('replies','id'), (select max(id) from replies));
select setval(pg_get_serial_sequence('actions','id'), (select max(id) from actions));
select setval(pg_get_serial_sequence('notifications','id'), (select max(id) from notifications));
select setval(pg_get_serial_sequence('devices','id'), (select max(id) from devices));
select setval(pg_get_serial_sequence('oauth_applications','id'), (select max(id) from oauth_applications));
select setval(pg_get_serial_sequence('oauth_access_tokens','id'), (select max(id) from oauth_access_tokens));
