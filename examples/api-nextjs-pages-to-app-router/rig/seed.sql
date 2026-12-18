-- The proof's own seed, the same on both sides (the original's prisma/seed.ts uses faker and random passwords).
-- Invented people and teams. Passwords: Ada-pass-123, Bob-pass-123, Cara-pass-123 (bcrypt, cost 12, as lib/auth.ts hashes).
-- Run after the original's migrations; `rig.sh reset` runs it again before every pass, so it empties the tables first.
BEGIN;
TRUNCATE "Account", "Session", "VerificationToken", "PasswordReset", "ApiKey", "Invitation", "TeamMember", "Team", "User" RESTART IDENTITY CASCADE;

INSERT INTO "User" (id, name, email, "emailVerified", password, image, "createdAt", "updatedAt", invalid_login_attempts, "lockedAt") VALUES
  ('11111111-1111-4111-8111-111111111111', 'Ada Lovelace', 'ada@example.com', '2026-02-01 10:00:00', '$2b$12$fhn8hMy0ZdiHpqEnJ0acMuM7jQLeoGfX.OtwU.RkiuSPFmJ.dLcbe', NULL, '2026-02-01 10:00:00', '2026-02-01 10:00:00', 0, NULL),
  ('22222222-2222-4222-8222-222222222222', 'Bob Stone', 'bob@example.com', '2026-02-01 10:05:00', '$2b$12$K.sMGENw/Tw1nUmwOFLRXeLBeKoVZ5Bd5YiMa.0GEgP3EEZJ7M7fe', NULL, '2026-02-01 10:05:00', '2026-02-01 10:05:00', 0, NULL),
  ('33333333-3333-4333-8333-333333333333', 'Cara Diaz', 'cara@example.com', '2026-02-01 10:10:00', '$2b$12$.KJ.Y7DmrGeuxG.owO2oa.MiGvlaequiTti2s0XxpNsCf62JNe5Vu', NULL, '2026-02-01 10:10:00', '2026-02-01 10:10:00', 0, NULL);

INSERT INTO "Team" (id, name, slug, domain, "defaultRole", "billingId", "billingProvider", "createdAt", "updatedAt") VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Acme', 'acme', NULL, 'MEMBER', NULL, NULL, '2026-02-01 11:00:00', '2026-02-01 11:00:00'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Bob''s Lab', 'bobs-lab', NULL, 'MEMBER', NULL, NULL, '2026-02-01 11:05:00', '2026-02-01 11:05:00');

INSERT INTO "TeamMember" (id, "teamId", "userId", role, "createdAt", "updatedAt") VALUES
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'OWNER', '2026-02-01 11:00:00', '2026-02-01 11:00:00'),
  ('a1000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222', 'MEMBER', '2026-02-02 09:00:00', '2026-02-02 09:00:00'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'OWNER', '2026-02-01 11:05:00', '2026-02-01 11:05:00');

INSERT INTO "Invitation" (id, "teamId", email, role, token, expires, "invitedBy", "createdAt", "updatedAt", "sentViaEmail", "allowedDomains") VALUES
  ('c1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'dan@example.com', 'MEMBER', 'seed-invitation-token-dan-0001', '2031-01-01 00:00:00', '11111111-1111-4111-8111-111111111111', '2026-02-03 09:00:00', '2026-02-03 09:00:00', true, '{}');

INSERT INTO "ApiKey" (id, name, "teamId", "hashedKey", "createdAt", "updatedAt", "expiresAt", "lastUsedAt") VALUES
  ('d1000000-0000-4000-8000-000000000001', 'CI key', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'seed-hashed-key-ci-0000000000000000000000000000000000000000000000', '2026-02-04 09:00:00', '2026-02-04 09:00:00', NULL, NULL);
COMMIT;
