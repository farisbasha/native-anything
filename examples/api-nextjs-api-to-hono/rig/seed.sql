-- Deterministic demo data for the screen comparison (same rows in both databases). psql -v pw=<bcrypt hash of "secret123">
insert into "user"(id,username,email,password,bio,image) values
 ('00000000-0000-4000-8000-000000000001','alice','alice@example.com',:'pw','Writes about type systems and tea.',''),
 ('00000000-0000-4000-8000-000000000002','bob','bob@example.com',:'pw',null,''),
 ('00000000-0000-4000-8000-000000000003','carol','carol@example.com',:'pw','Gardener, cyclist.','');
insert into tag(id,name) values
 ('10000000-0000-4000-8000-000000000001','typescript'),('10000000-0000-4000-8000-000000000002','tea'),
 ('10000000-0000-4000-8000-000000000003','garden'),('10000000-0000-4000-8000-000000000004','bikes');
insert into article(id,slug,title,description,body,created_at,updated_at,author_id,del,favorites_count) values
 ('20000000-0000-4000-8000-000000000001','why-types-help','Why types help','A short case for static types.','Types document intent.\n\nThey also catch mistakes **early**.','2026-01-05 10:00:00','2026-01-05 10:00:00','00000000-0000-4000-8000-000000000001',false,0),
 ('20000000-0000-4000-8000-000000000002','a-pot-of-oolong','A pot of oolong','Brewing notes.','Rinse the leaves, then steep for 40 seconds.','2026-01-06 10:00:00','2026-01-06 10:00:00','00000000-0000-4000-8000-000000000001',false,0),
 ('20000000-0000-4000-8000-000000000003','spring-beds','Spring beds','Getting the soil ready.','Turn the soil, add compost, wait a week.','2026-01-07 10:00:00','2026-01-07 10:00:00','00000000-0000-4000-8000-000000000003',false,0),
 ('20000000-0000-4000-8000-000000000004','commuting-by-bike','Commuting by bike','Gear and routes.','Lights, a lock and a rain jacket cover most days.','2026-01-08 10:00:00','2026-01-08 10:00:00','00000000-0000-4000-8000-000000000003',false,0),
 ('20000000-0000-4000-8000-000000000005','bobs-first-post','Bob''s first post','Hello.','Hello world.','2026-01-09 10:00:00','2026-01-09 10:00:00','00000000-0000-4000-8000-000000000002',false,0);
insert into articles_tags(article_id,tag_id) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002'),
 ('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000003'),
 ('20000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000004'),
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002');
insert into comment(id,created_at,updated_at,body,article_id,author_id,del) values
 ('30000000-0000-4000-8000-000000000001','2026-01-05 12:00:00','2026-01-05 12:00:00','Agreed, mostly.','20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',false),
 ('30000000-0000-4000-8000-000000000002','2026-01-05 13:00:00','2026-01-05 13:00:00','Try it on a big codebase.','20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003',false);
insert into follows(follower_id,following_id) values ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001');
insert into favorites(article_id,user_id) values ('20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002');
