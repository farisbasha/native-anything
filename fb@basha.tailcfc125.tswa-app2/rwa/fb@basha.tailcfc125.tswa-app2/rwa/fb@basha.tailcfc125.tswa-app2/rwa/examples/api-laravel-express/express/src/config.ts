/** Environment configuration. Laravel: config/*.php + .env. */
const env = process.env;

export const config = {
  port: Number(env.PORT ?? 3000),
  databaseUrl: env.DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5432/conduit',
  /** Laravel signs tokens with the raw APP_KEY string. Set JWT_SECRET to it to keep issued tokens valid. */
  jwtSecret: env.JWT_SECRET ?? '',
  /** Laravel: config/jwt.php `expiration` (seconds). */
  jwtExpiration: Number(env.JWT_EXPIRATION ?? 3600),
  bcryptRounds: Number(env.BCRYPT_ROUNDS ?? 10),
  /** Laravel: RateLimiter::for('api') in RouteServiceProvider, 60 per minute. */
  rateLimit: Number(env.API_RATE_LIMIT ?? 60),
  mail: {
    host: env.MAIL_HOST ?? '127.0.0.1',
    port: Number(env.MAIL_PORT ?? 1025),
    from: env.MAIL_FROM ?? 'Conduit <conduit@example.test>',
  },
  webhookUrl: env.WEBHOOK_URL ?? '',
};

export type Config = typeof config;
