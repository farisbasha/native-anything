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
	"\\",         // backslash
	"%25",        // encoded percent
	"%2e", "%2E", // encoded period
	"%00", // null
	"//",  // empty path segment
}

// Tomcat rejects an encoded slash or backslash itself, before any Spring filter, with its own HTML error page
// (ALLOW_ENCODED_SLASH and ALLOW_BACKSLASH are off by default).
var tomcatBlocked = []string{"%2f", "%2F", "%5c", "%5C"}

const tomcatBadRequest = `<!doctype html><html lang="en"><head><title>HTTP Status 400 – Bad Request</title><style type="text/css">body {font-family:Tahoma,Arial,sans-serif;} h1, h2, h3, b {color:white;background-color:#525D76;} h1 {font-size:22px;} h2 {font-size:16px;} h3 {font-size:14px;} p {font-size:12px;} a {color:black;} .line {height:1px;background-color:#525D76;border:none;}</style></head><body><h1>HTTP Status 400 – Bad Request</h1></body></html>`

// containerRejects answers what Tomcat answers for an encoded slash or backslash in the path. It returns true when it
// has answered.
func containerRejects(w http.ResponseWriter, r *http.Request) bool {
	raw, _, _ := strings.Cut(r.RequestURI, "?")
	for _, s := range tomcatBlocked {
		if strings.Contains(raw, s) {
			w.Header().Set("Content-Type", "text/html;charset=utf-8")
			// ErrorReportValve sets the response locale from the request's (Accept-Language, else the server default: en) and says so
			w.Header().Set("Content-Language", "en")
			w.WriteHeader(http.StatusBadRequest)
			_, _ = w.Write([]byte(tomcatBadRequest))
			return true
		}
	}
	return false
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
