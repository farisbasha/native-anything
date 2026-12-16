/** Environment configuration. Django: config/settings.py + the environment variables jwt-ninja reads. */
const env = process.env;

export const config = {
  port: Number(env.PORT ?? 3000),
  /** Django: DATABASE_URL (the PostgreSQL form). */
  databaseUrl: env.DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5432/conduit',
  /** jwt-ninja signs with the Django SECRET_KEY (HS256). Set JWT_SECRET to it to keep issued tokens valid. */
  jwtSecret: env.JWT_SECRET ?? '',
  /** jwt-ninja JWT_ACCESS_TOKEN_EXPIRE_SECONDS (its default is 300). */
  jwtAccessSeconds: Number(env.JWT_ACCESS_TOKEN_EXPIRE_SECONDS ?? 300),
  /** jwt-ninja JWT_SESSION_EXPIRE_SECONDS (its default is 365 * 3600). */
  sessionSeconds: Number(env.JWT_SESSION_EXPIRE_SECONDS ?? 365 * 3600),
  /** Django PBKDF2PasswordHasher iterations for Django 5.2. */
  pbkdf2Iterations: Number(env.PBKDF2_ITERATIONS ?? 1_000_000),
  mail: {
    host: env.MAIL_HOST ?? '127.0.0.1',
    port: Number(env.MAIL_PORT ?? 25),
    from: env.MAIL_FROM ?? 'Conduit <conduit@example.test>',
  },
  webhookUrl: env.WEBHOOK_URL ?? '',
};

export type Config = typeof config;
