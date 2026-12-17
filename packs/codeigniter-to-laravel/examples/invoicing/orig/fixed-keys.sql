-- The seed goes through the original's pages, which draw random values: the guest links of invoices and quotes (url keys), the cron
-- key, and the password hashes with their salts. Two builds (the judge's and the port job's) would then differ, so these values are
-- set to fixed ones after the seed. The hashes and salts are the original's own output for the two seed passwords (one local run of
-- seed.sh on 18 December 2026), so signing in works unchanged; the keys keep the application's format (32 or 16 hex characters).
UPDATE ip_invoices SET invoice_url_key = MD5(CONCAT('rwa-invoice-', invoice_id));
UPDATE ip_quotes SET quote_url_key = MD5(CONCAT('rwa-quote-', quote_id));
UPDATE ip_settings SET setting_value = LEFT(MD5('rwa-cron'), 16) WHERE setting_key = 'cron_key';
UPDATE ip_users SET user_password = '$2y$10$eV.GHZT5tNHu7QXTSqc6RuB0adU.EHO8qFOILw2KTQFb5X/rS1h/i', user_psalt = 'FUe0h8eBz/GGHIKPoadaPg' WHERE user_email = 'admin@example.test';
UPDATE ip_users SET user_password = '$2y$10$z7LVnOtoa1uTt4rJdhzMteQBaqgV2IQM2aD/OjYaKRDesni8iS7ge', user_psalt = 'mvi/s2XP0yH.HQmO2nB7Pg' WHERE user_email = 'guest@example.test';
