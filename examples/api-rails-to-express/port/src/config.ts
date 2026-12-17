/** Settings the original keeps in `Setting` (defaults) and in the environment. Same names, same defaults. */
const env = process.env;

/** `ENV.fetch("domain", "localhost").split(",").first.delete_prefix("*.")` (Setting.safe_domain) */
function safeDomain(): string {
  const first = (env.SITE_DOMAIN ?? 'localhost').split(',')[0];
  return first.startsWith('*.') ? first.slice(2) : first;
}

export const config = {
  port: Number(env.PORT ?? 3000),
  databaseUrl: env.DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5432/homeland',
  /** Setting.base_url: https://<domain> (Setting.protocol is https unless `https` is false). */
  baseUrl: `https://${safeDomain()}`,
  domain: safeDomain(),
  /** Setting.admin_emails, split on /[\s,]+/ */
  adminEmails: (env.ADMIN_EMAILS ?? 'admin@admin.com').split(/[\s,]+/).filter(Boolean),
  /** config/initializers/devise.rb */
  devisePepper: 'c7d4ed7d1ea1a7fee16e8a7ef80ca1d391fc3bb8e79a2da9ca23a68dc5c82e6cf3715a6f3d8369335372ab8be36a526bc2e778f17075ed241a1c14c5b93eea60',
  /** Devise lockable: config.maximum_attempts */
  maximumAttempts: 5,
  /** Setting defaults of the original (config: Setting.newbie_limit_time etc., all 0 / empty / false) */
  newbieLimitTime: 0,
  topicCreateLimitInterval: 0,
  topicCreateHourLimitCount: 0,
  banWordsOnReply: [] as string[],
  banWordsInBody: [] as string[],
  rejectNewbieReplyInTheEvening: false,
  nodeIdsHideInTopicsIndex: [] as number[],
};
