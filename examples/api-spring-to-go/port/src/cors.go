package main

import (
	"net"
	"net/http"
	"net/url"
	"slices"
	"strings"
)

// CORS as the original configures it (WebSecurityConfig.corsConfigurationSource) and as Spring Security's CorsFilter
// applies it (DefaultCorsProcessor, Spring 5.3), before the token filter and the security gate.

var (
	corsMethods = []string{"HEAD", "GET", "POST", "PUT", "DELETE", "PATCH"}
	corsHeaders = []string{"Authorization", "Cache-Control", "Content-Type"}
	// HttpMethod.resolve: anything else is null, which no configuration allows
	knownMethods = []string{"GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "TRACE"}
)

func defaultPort(scheme string) string {
	switch scheme {
	case "http":
		return "80"
	case "https":
		return "443"
	}
	return ""
}

// sameOrigin is CorsUtils.isCorsRequest's test: scheme, host and port of Origin equal those of the request.
func sameOrigin(r *http.Request, origin string) bool {
	u, err := url.Parse(origin)
	if err != nil || u.Scheme != "http" {
		return false
	}
	host, port, err := net.SplitHostPort(r.Host)
	if err != nil {
		host, port = r.Host, "80"
	}
	oport := u.Port()
	if oport == "" {
		oport = defaultPort(u.Scheme)
	}
	return u.Hostname() == host && oport == port
}

// requestHeaderList is HttpHeaders.getAccessControlRequestHeaders: comma-separated, trimmed, empty values dropped.
func requestHeaderList(r *http.Request) []string {
	var out []string
	for _, v := range r.Header.Values("Access-Control-Request-Headers") {
		for _, h := range strings.Split(v, ",") {
			if h = strings.TrimSpace(h); h != "" {
				out = append(out, h)
			}
		}
	}
	return out
}

// rejectCORS is DefaultCorsProcessor.rejectRequest: 403 with a plain body and no content type.
func rejectCORS(w http.ResponseWriter) {
	w.Header()["Content-Type"] = nil
	w.WriteHeader(http.StatusForbidden)
	_, _ = w.Write([]byte("Invalid CORS request"))
}

// applyCORS adds the Vary headers to every response and the CORS headers to a cross-origin request. It returns true
// when it has answered the request itself (a preflight, or a rejected request).
func applyCORS(w http.ResponseWriter, r *http.Request) bool {
	h := w.Header()
	h.Add("Vary", "Origin")
	h.Add("Vary", "Access-Control-Request-Method")
	h.Add("Vary", "Access-Control-Request-Headers")
	origins, hasOrigin := r.Header["Origin"]
	if !hasOrigin || sameOrigin(r, origins[0]) {
		return false
	}
	acrm, hasACRM := r.Header["Access-Control-Request-Method"]
	preflight := r.Method == http.MethodOptions && hasACRM
	if strings.TrimSpace(origins[0]) == "" {
		rejectCORS(w)
		return true
	}
	method := r.Method
	if preflight {
		method = acrm[0]
	}
	if !slices.Contains(knownMethods, method) || !slices.Contains(corsMethods, method) {
		rejectCORS(w)
		return true
	}
	var allowed []string
	if preflight {
		requested := requestHeaderList(r)
		for _, rh := range requested {
			for _, ah := range corsHeaders {
				if strings.EqualFold(rh, ah) {
					allowed = append(allowed, rh)
					break
				}
			}
		}
		if len(requested) > 0 && len(allowed) == 0 {
			rejectCORS(w)
			return true
		}
	}
	h.Set("Access-Control-Allow-Origin", "*")
	if !preflight {
		return false
	}
	h.Set("Access-Control-Allow-Methods", strings.Join(corsMethods, ","))
	if len(allowed) > 0 {
		h.Set("Access-Control-Allow-Headers", strings.Join(allowed, ", "))
	}
	w.WriteHeader(http.StatusOK)
	return true
}
