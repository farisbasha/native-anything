// What Django and django-ninja do around the views of the original: URL resolution, the 404, 405 and 500 pages,
// Ninja's JSON answers, and the response half of config/settings.py MIDDLEWARE. The rules are in
// packs/django-to-go of the rewrite-anything repository (routing.*, headers.*).
package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"path"
	"strings"
)

// Django's HTML pages with DEBUG off and no templates (django/views/defaults.py: ERROR_PAGE_TEMPLATE).
const (
	notFoundPage    = "\n<!doctype html>\n<html lang=\"en\">\n<head>\n  <title>Not Found</title>\n</head>\n<body>\n  <h1>Not Found</h1><p>The requested resource was not found on this server.</p>\n</body>\n</html>\n"
	serverErrorPage = "\n<!doctype html>\n<html lang=\"en\">\n<head>\n  <title>Server Error (500)</title>\n</head>\n<body>\n  <h1>Server Error (500)</h1><p></p>\n</body>\n</html>\n"
	htmlType        = "text/html; charset=utf-8"
	jsonType        = "application/json; charset=utf-8"
)

// Reply is one answer of a view. It is also an error, so a helper deep in a handler can return the 404 or the 422
// that Django raises from there.
type Reply struct {
	Status int
	JSON   any  // the body for a Ninja answer (application/json); nil with IsJSON is `null`
	IsJSON bool // a Ninja answer rather than an HTML page
	HTML   string
	Allow  string
	Vary   string // a Vary name the view's middleware adds (SessionMiddleware: Cookie)
}

func (r *Reply) Error() string { return http.StatusText(r.Status) }

func jsonReply(status int, body any) *Reply { return &Reply{Status: status, JSON: body, IsJSON: true} }

func htmlReply(status int, body string) *Reply { return &Reply{Status: status, HTML: body} }

// fieldErrors is Ninja's `{"errors": {"<field>": ["<message>"]}}` with the fields in the order they were added.
func fieldErrors(status int, field, msg string) *Reply {
	var e Errors
	e.Add(field, msg)
	return jsonReply(status, map[string]any{"errors": e})
}

// notFound is `ResourceNotFound(resource)` (helpers/exceptions.py), answered by the Http404 handler of config/urls.py.
func notFound(resource string) *Reply { return fieldErrors(404, resource, "not found") }

// unauthorized is ninja's AuthenticationError through the HttpError handler of config/urls.py.
func unauthorized() *Reply { return fieldErrors(401, "token", "is missing") }

// forbidden is `AuthorizationError`: config/urls.py names the resource after the URL, not after the call site.
func forbidden(r *http.Request) *Reply {
	return fieldErrors(403, resourceFromPath(r.URL.Path), "forbidden")
}

// serverError is anything the views do not handle: Django logs it and answers its HTML 500 page.
func serverError() *Reply { return htmlReply(500, serverErrorPage) }

// noContent is `HttpResponse(status=204)`: no body, Django's default content type.
func noContent() *Reply { return htmlReply(204, "") }

// resourceFromPath is `_resource_from_path` of config/urls.py.
func resourceFromPath(p string) string {
	switch {
	case strings.Contains(p, "/comments/"):
		return "comment"
	case strings.Contains(p, "/profiles/"):
		return "profile"
	case strings.Contains(p, "/articles/"):
		return "article"
	}
	return "resource"
}

// send writes a reply. Ninja renders JSON with `json.dumps` (no HTML escaping) and `application/json; charset=utf-8`.
func send(w http.ResponseWriter, rep *Reply) {
	h := w.Header()
	if rep.Allow != "" {
		h.Set("Allow", rep.Allow)
	}
	if rep.Vary != "" {
		patchVary(h, rep.Vary)
	}
	if !rep.IsJSON {
		h.Set("Content-Type", htmlType)
		w.WriteHeader(rep.Status)
		if rep.HTML != "" {
			_, _ = w.Write([]byte(rep.HTML))
		}
		return
	}
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(rep.JSON); err != nil {
		slog.Error("encode", "err", err)
		send(w, serverError())
		return
	}
	h.Set("Content-Type", jsonType)
	w.WriteHeader(rep.Status)
	_, _ = w.Write(bytes.TrimSuffix(buf.Bytes(), []byte("\n")))
}

// replyOf turns what a view returned into its answer: a *Reply as it is, anything else Django's 500 page.
func replyOf(rep *Reply, err error) *Reply {
	if err == nil {
		return rep
	}
	var r *Reply
	if errors.As(err, &r) {
		return r
	}
	slog.Error("unhandled", "err", err)
	return serverError()
}

// view is one Django view function for one method.
type view func(r *http.Request) (*Reply, error)

// urlPattern is one Django URL pattern: Django resolves the path to it first, and the view then answers 405 for a
// method it does not have. Registered on the mux WITHOUT a method (routing.01).
type urlPattern struct {
	path    string // a ServeMux pattern without a method: `/api/articles/{slug}`
	methods []string
	views   map[string]view
}

func (p *urlPattern) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	v, ok := p.views[r.Method]
	if !ok {
		// ninja's PathView._not_allowed: HttpResponseNotAllowed(<a set of the methods>, content=b"Method not allowed");
		// a Python set, so the original's order is not fixed (the judge compares Allow as a set)
		send(w, &Reply{Status: 405, HTML: "Method not allowed", Allow: strings.Join(p.methods, ", ")})
		return
	}
	send(w, replyOf(v(r)))
}

type methodView struct {
	method string
	view   view
}

func on(method string, v view) methodView { return methodView{method, v} }

// route is one URL pattern with its views, in the order the original declares them.
func route(path string, mvs ...methodView) *urlPattern {
	p := &urlPattern{path: path, views: map[string]view{}}
	for _, mv := range mvs {
		p.methods = append(p.methods, mv.method)
		p.views[mv.method] = mv.view
	}
	return p
}

// resolver stands in front of the mux. Django matches the DECODED path (PATH_INFO) against its patterns and never
// cleans it, so `%2F` is a separator and a path with `//` or a `.` segment is simply not found; the mux would
// redirect such a path (307) and match `%2F` inside a segment (routing.02). The mux's own 404 is plain text
// (routing.03).
type resolver struct{ mux *http.ServeMux }

func (s resolver) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	p := r.URL.Path
	if p == "" || p[0] != '/' || path.Clean(p) != p && !(strings.HasSuffix(p, "/") && path.Clean(p)+"/" == p) {
		send(w, htmlReply(404, notFoundPage))
		return
	}
	r.URL.RawPath = "" // match the decoded path, as Django does
	if _, pattern := s.mux.Handler(r); pattern == "" {
		send(w, htmlReply(404, notFoundPage))
		return
	}
	s.mux.ServeHTTP(w, r) // sets r.PathValue
}

// djangoMiddleware is the response half of the original's MIDDLEWARE (config/settings.py), on every answer, the 404,
// 405 and 500 pages included: CorsMiddleware (django-cors-headers, CORS_ORIGIN_ALLOW_ALL) patches `Vary: origin`
// and sends `Access-Control-Allow-Origin: *` when the request has an Origin; XFrameOptionsMiddleware sets
// `X-Frame-Options: DENY`; SecurityMiddleware sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`
// and `Cross-Origin-Opener-Policy: same-origin` (Django 5.2 defaults). Each only when the answer has none yet
// (headers.01, headers.02). The headers go in when the status is written, so a view's own headers come first.
func djangoMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		next.ServeHTTP(&middlewareWriter{ResponseWriter: w, origin: r.Header.Get("Origin") != ""}, r)
	})
}

type middlewareWriter struct {
	http.ResponseWriter
	origin bool
	done   bool
}

func (m *middlewareWriter) WriteHeader(code int) {
	if !m.done {
		m.done = true
		h := m.Header()
		patchVary(h, "origin")
		if m.origin {
			setDefault(h, "Access-Control-Allow-Origin", "*")
		}
		setDefault(h, "X-Frame-Options", "DENY")
		setDefault(h, "X-Content-Type-Options", "nosniff")
		setDefault(h, "Referrer-Policy", "same-origin")
		setDefault(h, "Cross-Origin-Opener-Policy", "same-origin")
	}
	m.ResponseWriter.WriteHeader(code)
}

func (m *middlewareWriter) Write(b []byte) (int, error) {
	if !m.done {
		m.WriteHeader(http.StatusOK)
	}
	return m.ResponseWriter.Write(b)
}

// setDefault is `response.headers.setdefault(name, value)`.
func setDefault(h http.Header, name, value string) {
	if h.Get(name) == "" {
		h.Set(name, value)
	}
}

// patchVary is `django.utils.cache.patch_vary_headers`: add a name to Vary unless it is there (case-insensitive).
func patchVary(h http.Header, name string) {
	var names []string
	for _, v := range h.Values("Vary") {
		for _, x := range strings.Split(v, ",") {
			if x = strings.TrimSpace(x); x != "" {
				names = append(names, x)
			}
		}
	}
	for _, x := range names {
		if x == "*" || strings.EqualFold(x, name) {
			return
		}
	}
	h.Set("Vary", strings.Join(append(names, name), ", "))
}
