package main

import "net/http"

// writeSecurityHeaders writes what Spring Security 5's default HeaderWriterFilter writes (the original's
// WebSecurityConfig keeps http.headers() as it is) on every response of the filter chain: the CORS refusals and
// preflight answers, the entry point's 401, 403 and the Boot error page included. HSTS is written only on HTTPS.
// Spring writes them when the response is committed and leaves a header the application set; no handler of the
// original sets one of these, so setting them before the chain gives the same answers. Rule headers.01 of
// packs/spring-to-go.
func writeSecurityHeaders(h http.Header) {
	// CacheControlHeadersWriter
	h.Set("Cache-Control", "no-cache, no-store, max-age=0, must-revalidate")
	h.Set("Pragma", "no-cache")
	h.Set("Expires", "0")
	// XContentTypeOptionsHeaderWriter, XXssProtectionHeaderWriter (5.x default "1; mode=block"), XFrameOptionsHeaderWriter
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("X-XSS-Protection", "1; mode=block")
	h.Set("X-Frame-Options", "DENY")
}
