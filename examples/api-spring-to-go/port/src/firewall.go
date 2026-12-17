package main

import (
	"net/http"
	"strings"
)

// Spring Security's StrictHttpFirewall (5.6 defaults) checks the raw request path before any filter, the CORS filter
// included. A rejected request ends on the container's error dispatch, which the security gate stops: 401, no body,
// no Vary.
var firewallBlocked = []string{
	";", "%3b", "%3B", // semicolon
	"%2f", "%2F", // encoded slash
	"%5c", "%5C", "\\", // backslash
	"%25",        // encoded percent
	"%2e", "%2E", // encoded period
	"%00", // null
	"//",  // empty path segment
}

func firewallRejects(r *http.Request) bool {
	raw, _, _ := strings.Cut(r.RequestURI, "?")
	for _, s := range firewallBlocked {
		if strings.Contains(raw, s) {
			return true
		}
	}
	for _, seg := range strings.Split(raw, "/") {
		if seg == "." || seg == ".." {
			return true
		}
	}
	return false
}
