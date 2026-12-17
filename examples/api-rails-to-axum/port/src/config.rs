//! Settings the original keeps in `Setting` (all at their defaults) and in the environment, with the same names.

/// `Setting.safe_domain`: `ENV.fetch("domain", "localhost").split(",").first.delete_prefix("*.")`.
pub fn domain() -> String {
    let d = std::env::var("SITE_DOMAIN").unwrap_or_else(|_| "localhost".into());
    let first = d.split(',').next().unwrap_or("").to_string();
    first.strip_prefix("*.").map(|s| s.to_string()).unwrap_or(first)
}

/// `Setting.base_url`: https unless `https` is false.
pub fn base_url() -> String {
    format!("https://{}", domain())
}

/// `Setting.admin_emails`, split on `/[\s,]+/`.
pub fn admin_emails() -> Vec<String> {
    std::env::var("ADMIN_EMAILS")
        .unwrap_or_else(|_| "admin@admin.com".into())
        .split(|c: char| c.is_whitespace() || c == ',')
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .collect()
}

/// `config/initializers/devise.rb` `config.pepper`.
pub const DEVISE_PEPPER: &str = "c7d4ed7d1ea1a7fee16e8a7ef80ca1d391fc3bb8e79a2da9ca23a68dc5c82e6cf3715a6f3d8369335372ab8be36a526bc2e778f17075ed241a1c14c5b93eea60";

/// Devise lockable `config.maximum_attempts`.
pub const MAXIMUM_ATTEMPTS: i64 = 5;

/// The rig's patch to the original makes `last_active_mark` strictly increasing; the port does the same when set.
pub fn strict_active_mark() -> bool {
    std::env::var("RWA_STRICT_ACTIVE_MARK").is_ok_and(|v| v == "1")
}
