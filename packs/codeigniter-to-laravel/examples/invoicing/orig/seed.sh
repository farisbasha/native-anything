#!/usr/bin/env bash
# Seeds the original through its own pages (sign-in, forms and the AJAX endpoints its screens call), after setup.sh.
# Usage: seed.sh <base-url>. Every value is fixed; the server clock is frozen, so dates and amounts are the same on every build.
set -euo pipefail
B="${1:?base}/index.php"
jar="$(mktemp)"; ua='Mozilla/5.0 (X11; Linux x86_64) rwa-seed'
tok() { awk '$6=="ip_csrf_cookie"{print $7}' "$jar"; }
get() { curl -sf -A "$ua" -b "$jar" -c "$jar" -o /dev/null "$B/$1"; }
number_on() { curl -sf -A "$ua" -b "$jar" -c "$jar" "$B/$1" | tr '\n' ' ' | sed -nE 's/.*id="'"$2"'"[^>]*value="([^"]*)".*/\1/p'; }
post() { local p="$1"; shift; curl -sf -A "$ua" -b "$jar" -c "$jar" -X POST "$B/$p" --data-urlencode "_ip_csrf=$(tok)" "$@"; }
form() { local code; code=$(post "$@" -o /dev/null -w '%{http_code}'); [ "$code" = 303 ] || { echo "seed: $1 answered $code" >&2; exit 1; }; }
ajax() { local out; out=$(post "$@" -H 'X-Requested-With: XMLHttpRequest'); case "$out" in *'"success":1'*) echo "$out" ;; *) echo "seed: $1 answered $out" >&2; exit 1 ;; esac; }
id_of() { sed -E 's/.*"'"$1"'":"?([0-9]+).*/\1/'; }

get sessions/login
form sessions/login --data-urlencode email=admin@example.test --data-urlencode password=proof-password-1 --data-urlencode btn_login=1

# a second account: a guest (user type 2), who may only see the client portal
get users/form
form users/form --data-urlencode user_type=2 --data-urlencode 'user_name=Gus Guest' --data-urlencode user_email=guest@example.test \
  --data-urlencode user_password=proof-password-2 --data-urlencode user_passwordv=proof-password-2 --data-urlencode user_language=system \
  --data-urlencode user_country=GB --data-urlencode btn_submit=1

# a tax rate
get tax_rates/form
form tax_rates/form --data-urlencode tax_rate_name=VAT --data-urlencode tax_rate_percent=20 --data-urlencode btn_submit=1

# clients: name, surname, active, e-mail, city, country (one inactive, one with non-ASCII text)
client() {
  get clients/form
  form clients/form --data-urlencode client_title= --data-urlencode "client_name=$1" --data-urlencode "client_surname=$2" --data-urlencode "client_active=$3" \
    --data-urlencode "client_email=$4" --data-urlencode "client_city=$5" --data-urlencode "client_country=$6" \
    --data-urlencode client_language=system --data-urlencode btn_submit=1
}
client 'Acme Corporation' '' 1 billing@acme.example 'Springfield' US
client 'Blue River Ltd' '' 1 accounts@blueriver.example 'Leeds' GB
client 'Carla' 'Díaz' 1 carla@diaz.example 'Sevilla' ES
client 'Delta Studio' '' 1 hello@delta.example 'Rotterdam' NL
client 'Echo Labs' '' 0 info@echo.example 'Austin' US
client 'Fern & Müller GmbH' '' 1 office@fern.example 'Köln' DE

# invoices: create (client, date), then save items and a status. Status 1 draft, 2 sent, 3 viewed, 4 paid.
items() { # owner-key owner-id name|description|quantity|price|tax_rate_id ...
  local key=$1 owner=$2 extra=''; shift 2
  [ "$key" = invoice_id ] && extra='"item_task_id":"",'
  local out='[' first=1 n=0 row name desc qty price tax
  for row in "$@"; do
    IFS='|' read -r name desc qty price tax <<<"$row"; n=$((n+1))
    [ $first = 1 ] || out="$out,"; first=0
    out="$out{\"$key\":\"$owner\",\"item_id\":\"\",\"item_name\":\"$name\",\"item_description\":\"$desc\",\"item_quantity\":\"$qty\",\"item_price\":\"$price\",\"item_tax_rate_id\":\"$tax\",\"item_discount_amount\":\"\",\"item_product_id\":\"\",\"item_product_unit_id\":\"\",$extra\"item_order\":\"$n\"}"
  done
  echo "$out]"
}
invoice() { # client date due status items...
  local client=$1 date=$2 due=$3 status=$4; shift 4
  local id; id=$(ajax invoices/ajax/create --data-urlencode "client_id=$client" --data-urlencode "invoice_date_created=$date" \
    --data-urlencode invoice_group_id=3 --data-urlencode invoice_password= --data-urlencode user_id=1 --data-urlencode payment_method= | id_of invoice_id)
  local num; num=$(number_on "invoices/view/$id" invoice_number)
  ajax invoices/ajax/save --data-urlencode "invoice_id=$id" --data-urlencode "invoice_number=$num" --data-urlencode "invoice_date_created=$date" \
    --data-urlencode "invoice_date_due=$due" --data-urlencode "invoice_status_id=$status" --data-urlencode invoice_password= \
    --data-urlencode invoice_terms= --data-urlencode payment_method= --data-urlencode invoice_discount_amount= --data-urlencode invoice_discount_percent= \
    --data-urlencode "items=$(items invoice_id "$id" "$@")" >/dev/null
  echo "$id"
}
i1=$(invoice 1 03/02/2026 04/01/2026 2 'Consulting|March workshop|8|150|0' 'Travel|Train tickets|1|84.5|0')
i2=$(invoice 1 05/04/2026 06/03/2026 2 'Consulting|May retainer|10|150|1')
i3=$(invoice 2 05/11/2026 06/10/2026 3 'Design|Logo refresh|1|1200|1' 'Printing|Business cards|500|0.12|1')
i4=$(invoice 3 04/20/2026 05/20/2026 2 'Translation|Contract, 12 pages|12|35|0')
i5=$(invoice 4 05/28/2026 06/27/2026 1 'Hosting|Annual plan|1|240|1')
i6=$(invoice 6 05/15/2026 06/14/2026 2 'Audit|Q1 books|1|980|1' 'Overtime|Weekend|3|95|1')
i7=$(invoice 2 06/01/2026 07/01/2026 1 'Support|June hours|6|75|1')

# payments: method 1 cash, 2 credit card. i1 paid in full (becomes paid), i3 in part.
payment() {
  get payments/form
  form payments/form --data-urlencode "invoice_id=$1" --data-urlencode "payment_date=$2" --data-urlencode "payment_amount=$3" \
    --data-urlencode "payment_method_id=$4" --data-urlencode "payment_note=$5" --data-urlencode btn_submit=1
}
payment "$i1" 04/02/2026 1284.50 2 'Paid by card'
payment "$i3" 05/20/2026 500.00 1 'Deposit'
payment "$i6" 05/30/2026 1000.00 1 ''

# quotes: create, then items and a status. Status 1 draft, 2 sent, 3 viewed, 4 approved, 5 rejected, 6 canceled.
quote() {
  local client=$1 date=$2 expires=$3 status=$4; shift 4
  local id; id=$(ajax quotes/ajax/create --data-urlencode "client_id=$client" --data-urlencode "quote_date_created=$date" \
    --data-urlencode invoice_group_id=4 --data-urlencode quote_password= --data-urlencode user_id=1 | id_of quote_id)
  local num; num=$(number_on "quotes/view/$id" quote_number)
  ajax quotes/ajax/save --data-urlencode "quote_id=$id" --data-urlencode "quote_number=$num" --data-urlencode "quote_date_created=$date" \
    --data-urlencode "quote_date_expires=$expires" --data-urlencode "quote_status_id=$status" --data-urlencode quote_password= \
    --data-urlencode notes= --data-urlencode quote_discount_amount= --data-urlencode quote_discount_percent= \
    --data-urlencode "items=$(items quote_id "$id" "$@")" >/dev/null
  echo "$id"
}
quote 1 05/02/2026 06/01/2026 2 'Consulting|Q3 workshop series|24|140|0' >/dev/null
quote 4 05/20/2026 06/19/2026 4 'Website|Five pages|1|3200|1' >/dev/null
quote 5 04/10/2026 05/10/2026 5 'Research|Market study|1|1500|0' >/dev/null
quote 2 05/30/2026 06/29/2026 1 'Design|Brochure|1|900|1' >/dev/null

get sessions/logout
rm -f "$jar"
echo "seeded: 1 guest account, 1 tax rate, 6 clients, 7 invoices, 3 payments, 4 quotes"
