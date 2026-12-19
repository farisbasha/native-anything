#!/bin/bash
# requests.sh <base-url> <out-dir>: a dozen requests against the original; status, headers and body of each in out-dir.
set -u
B=$1; O=$2; mkdir -p "$O"
GOOD='Authorization: Basic Y2hzYWtlbGw6aG9tZWNpbmVtYQ=='      # chsakell:homecinema (the README's account)
BADPW='Authorization: Basic Y2hzYWtlbGw6d3Jvbmc='             # chsakell:wrong
MALF='Authorization: Basic !!notbase64!!'
EMPTY='Authorization: Basic'
J='Content-Type: application/json'
n=0
req() { # name method path [curl args...]
  local name=$1 m=$2 p=$3; shift 3; n=$((n+1))
  curl -s -m 60 -X "$m" -D "$O/$name.h" -o "$O/$name.b" "$@" "$B$p" || echo "curl failed $?" > "$O/$name.err"
  head -n 1 "$O/$name.h" | tr -d '\r'; echo "  <- $m $p ($name)"
}
req 01-latest GET /api/movies/latest
req 02-genres GET /api/genres
req 03-movies-page GET /api/movies/0/3
req 04-details-anon GET /api/movies/details/1
req 05-details-auth GET /api/movies/details/1 -H "$GOOD"
req 06-details-badpw GET /api/movies/details/1 -H "$BADPW"
req 07-details-malformed GET /api/movies/details/1 -H "$MALF"
req 08-details-empty GET /api/movies/details/1 -H "$EMPTY"
req 09-details-missing GET /api/movies/details/9999 -H "$GOOD"
req 10-login-ok POST /api/Account/authenticate -H "$J" --data '{"username":"chsakell","password":"homecinema"}'
req 11-login-bad POST /api/Account/authenticate -H "$J" --data '{"username":"chsakell","password":"nope"}'
req 12-register-invalid POST /api/Account/register -H "$J" --data '{}'
req 13-register-ok POST /api/Account/register -H "$J" --data '{"username":"probe1","password":"probepass1","email":"probe1@example.com"}'
req 14-register-dup POST /api/Account/register -H "$J" --data '{"username":"probe1","password":"probepass1","email":"probe1@example.com"}'
req 15-stocks GET /api/stocks/movie/1 -H "$GOOD"
req 16-movie-add-invalid POST /api/movies/add -H "$GOOD" -H "$J" --data '{"Title":""}'
req 17-rent POST /api/rentals/rent/1/1 -H "$GOOD"
req 18-history GET /api/rentals/1/rentalhistory -H "$GOOD"
req 19-not-found GET /api/nothing-here
req 20-customers GET /api/customers/search/0/4 -H "$GOOD"
req 21-customer-register-invalid POST /api/customers/register -H "$GOOD" -H "$J" --data '{"FirstName":"A"}'
req 22-wrong-method DELETE /api/movies/latest
req 23-bad-json POST /api/Account/authenticate -H "$J" --data '{"username":'
