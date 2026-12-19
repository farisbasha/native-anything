package main

// Settings the original keeps in `Setting` (all at their defaults) and in the environment, with the same names.

import (
	"os"
	"strings"
)

func env(k, def string) string {
	if v, ok := os.LookupEnv(k); ok {
		return v
	}
	return def
}

// siteDomain is `Setting.safe_domain`: `ENV.fetch("domain", "localhost").split(",").first.delete_prefix("*.")`.
func siteDomain() string {
	first := strings.Split(env("SITE_DOMAIN", "localhost"), ",")[0]
	return strings.TrimPrefix(first, "*.")
}

// baseURL is `Setting.base_url`: https unless `https` is false.
func baseURL() string { return "https://" + siteDomain() }

// adminEmails is `Setting.admin_emails`, split on `/[\s,]+/`.
func adminEmails() []string {
	return strings.FieldsFunc(env("ADMIN_EMAILS", "admin@admin.com"), func(r rune) bool {
		return r == ',' || r == ' ' || r == '\t' || r == '\n' || r == '\r' || r == '\v' || r == '\f'
	})
}

// devisePepper is `config/initializers/devise.rb` `config.pepper`.
const devisePepper = "c7d4ed7d1ea1a7fee16e8a7ef80ca1d391fc3bb8e79a2da9ca23a68dc5c82e6cf3715a6f3d8369335372ab8be36a526bc2e778f17075ed241a1c14c5b93eea60"

// maximumAttempts is Devise lockable `config.maximum_attempts`.
const maximumAttempts = 5

// strictActiveMark: the rig's patch to the original makes `last_active_mark` strictly increasing; the port does the
// same when RWA_STRICT_ACTIVE_MARK=1 (patches/README.md).
func strictActiveMark() bool { return os.Getenv("RWA_STRICT_ACTIVE_MARK") == "1" }
