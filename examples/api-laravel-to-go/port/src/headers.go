package main

// The headers the original's framework adds to every answer (rules headers.01 and headers.02 of packs/laravel-to-go):
//
//   - `Illuminate\Http\Middleware\HandleCors` (global, app/Http/Kernel.php) with fruitcake/php-cors 1.2.0 and
//     config/cors.php: paths `api/*` and `sanctum/csrf-cookie`, every origin and method, the headers
//     `Content-Type, X-Requested-With, Authorization`, `max_age` 864000, `supports_credentials` true. With
//     credentials php-cors never sends `*`: it echoes the request's `Origin` and always adds `Vary: Origin`.
//   - Symfony's `ResponseHeaderBag`: an answer without `Cache-Control` gets `no-cache, private`.

import (
	"net/http"
	"strings"
)

// corsPath is `HandleCors::hasMatchingPath`: `$request->is('api/*')` or `is('sanctum/csrf-cookie')`.
func corsPath(path string) bool {
	return (strings.HasPrefix(path, "/api/") && len(path) > len("/api/")) || path == "/sanctum/csrf-cookie"
}

// vary is `CorsService::varyHeader`: append unless the name is already in the `", "`-separated list.
func vary(h http.Header, name string) {
	cur := h.Get("Vary")
	if cur == "" {
		h.Set("Vary", name)
		return
	}
	for _, x := range strings.Split(cur, ", ") {
		if x == name {
			return
		}
	}
	h.Set("Vary", cur+", "+name)
}

// allowOrigin is `configureAllowedOrigin` for every origin with credentials; it reports whether it echoed one.
func allowOrigin(h http.Header, origin string) bool {
	set := origin != ""
	if set {
		h.Set("Access-Control-Allow-Origin", origin)
	}
	vary(h, "Origin")
	return set
}

// corsActual is `addActualRequestHeaders` (no exposed headers are configured).
func corsActual(h http.Header, origin string) {
	if allowOrigin(h, origin) {
		h.Set("Access-Control-Allow-Credentials", "true")
	}
}

// corsPreflight is `handlePreflightRequest` with `addPreflightRequestHeaders`, then HandleCors' own
// `varyHeader('Access-Control-Request-Method')`.
func corsPreflight(h http.Header, origin, asked string) {
	if allowOrigin(h, origin) {
		h.Set("Access-Control-Allow-Credentials", "true")
		vary(h, "Access-Control-Request-Method")
		h.Set("Access-Control-Allow-Methods", strings.ToUpper(asked)) // allowed_methods ['*']: the method asked for
		h.Set("Access-Control-Allow-Headers", "Content-Type, X-Requested-With, Authorization")
		h.Set("Access-Control-Max-Age", "864000")
	}
	vary(h, "Access-Control-Request-Method")
}

// symfonyCacheControl is `ResponseHeaderBag::computeCacheControlValue` when the application set no cache header.
func symfonyCacheControl(h http.Header) {
	if h.Get("Cache-Control") == "" {
		h.Set("Cache-Control", "no-cache, private")
	}
}
