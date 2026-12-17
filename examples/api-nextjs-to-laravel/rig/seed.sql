-- The data both sides start from, loaded after every reset. Same file on both sides; never re-seeded per side.
-- Rows 1: what the original's own seed script (lib/db/seed.ts at the pinned commit) wrote on 17 December 2026: test@test.com /
-- admin123 (its bcryptjs hash, cost 10), "Test Team", owner. Rows 2+: fixtures of the pre-registration (docs/nextjs-to-laravel.md):
-- a second member, one pending invitation, five activity rows dated relative to the reset so relative times read the same any day.
TRUNCATE activity_logs, invitations, team_members, teams, users RESTART IDENTITY CASCADE;

INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at) VALUES
  (1, NULL, 'test@test.com', '$2b$10$wAARBueBgb.dwRY3VJ48I.bNvhJI0.7SnxnZ1CMX71vTBEN/MU3.K', 'owner', '2026-12-17 08:59:11.833015', '2026-12-17 08:59:11.833015'),
  (2, 'Mira Member', 'member@test.com', '$2b$10$wAARBueBgb.dwRY3VJ48I.bNvhJI0.7SnxnZ1CMX71vTBEN/MU3.K', 'member', '2026-12-17 09:10:00', '2026-12-17 09:10:00');
INSERT INTO teams (id, name, created_at, updated_at) VALUES
  (1, 'Test Team', '2026-12-17 08:59:11.85', '2026-12-17 08:59:11.85');
INSERT INTO team_members (id, user_id, team_id, role, joined_at) VALUES
  (1, 1, 1, 'owner', '2026-12-17 08:59:11.86'),
  (2, 2, 1, 'member', '2026-12-17 09:10:00');
INSERT INTO invitations (id, team_id, email, role, invited_by, invited_at, status) VALUES
  (1, 1, 'invited@test.com', 'member', 1, '2026-12-17 09:20:00', 'pending');
INSERT INTO activity_logs (id, team_id, user_id, action, timestamp, ip_address) VALUES
  (1, 1, 1, 'SIGN_UP', now() - interval '3 days', ''),
  (2, 1, 1, 'CREATE_TEAM', now() - interval '3 days' + interval '1 second', ''),
  (3, 1, 1, 'UPDATE_ACCOUNT', now() - interval '5 hours', ''),
  (4, 1, 1, 'INVITE_TEAM_MEMBER', now() - interval '2 hours', ''),
  (5, 1, 2, 'SIGN_IN', now() - interval '40 minutes', '');

SELECT setval('users_id_seq', 2), setval('teams_id_seq', 1), setval('team_members_id_seq', 2),
  setval('invitations_id_seq', 1), setval('activity_logs_id_seq', 5);
