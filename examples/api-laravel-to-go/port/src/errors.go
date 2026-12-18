package main

// The answers of `app/Exceptions/Handler.php` and Laravel's exception handler in production (`APP_DEBUG=false`, the
// client sends `Accept: application/json`). `response()->json()` is compact with `\/`; the handler's own JSON for an
// HTTP exception (`prepareJsonResponse`) is pretty-printed with unescaped slashes (rules errors.01 to errors.04).

import (
	"fmt"
	"log"
	"net/http"
)

// reply is a finished answer: status, headers and body. Handlers return one, or a failure that is one.
type reply struct {
	status int
	header http.Header
	body   []byte
}

func (r *reply) Error() string { return fmt.Sprintf("answer %d", r.status) }

func raw(status int, contentType string, body []byte) *reply {
	h := http.Header{}
	if contentType != "" {
		h.Set("Content-Type", contentType)
	}
	return &reply{status: status, header: h, body: body}
}

// jsonReply is `response()->json($data, $status)`: `application/json`, no charset (Symfony's JsonResponse).
func jsonReply(status int, v any) *reply { return raw(status, "application/json", phpEncode(v)) }

// httpException is the handler's JSON for an HttpException: `{"message": ...}`, pretty-printed.
func httpException(status int, message string) *reply {
	return raw(status, "application/json", phpEncodePretty(obj("message", message)))
}

// serverError is any unhandled exception (a database error, a failing listener): 500 `Server Error`.
func serverError(err error) *reply {
	log.Printf("server error: %v", err)
	return httpException(500, "Server Error")
}

// notFound is `ModelNotFoundException` through the app's renderable: compact JSON.
func notFound() *reply { return jsonReply(404, obj("message", "Resource not found.")) }

// unauthenticated is `AuthenticationException` for a JSON request.
func unauthenticated() *reply { return jsonReply(401, obj("message", "Unauthenticated.")) }

// forbidden: `AuthorizationException` becomes an `AccessDeniedHttpException`.
func forbidden() *reply { return httpException(403, "This action is unauthorized.") }

// validationFailed is `ValidationException::invalidJson`: the first message, "(and N more errors)", then every
// message by attribute in the order the rules ran.
func validationFailed(e *fieldErrors) *reply {
	var all []string
	for _, k := range e.keys {
		all = append(all, e.msgs[k]...)
	}
	message := "The given data was invalid."
	if len(all) > 0 {
		message = all[0]
		switch n := len(all) - 1; {
		case n == 1:
			message += " (and 1 more error)"
		case n > 1:
			message += fmt.Sprintf(" (and %d more errors)", n)
		}
	}
	errs := newObj()
	for _, k := range e.keys {
		errs.Set(k, e.msgs[k])
	}
	return jsonReply(422, obj("message", message, "errors", errs))
}
