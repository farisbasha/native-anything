---
when: phase=port|fix, mode=api, area=routing
level: should
check: review
evidence: examples/api-rails-to-express/port/src/routes.ts
---
# Routing, params and the error pages

| id | Rails | Express | Why |
|---|---|---|---|
| routing.01 | `resources :topics` | One route table in one file, one entry per verb and path, in the order Rails lists them: member and collection routes first, then index, create, new, edit, show, update, destroy | `GET /topics/new` and `GET /topics/:id/edit` exist as routes even when the controller has no such action. They answer the 404 page, not the catch-all. |
| routing.02 | An action the controller does not define (`GET /devices`, `DELETE /nodes/1`) | A table entry that answers the public 404 | Rails raises `ActionNotFound`: HTML page, or `{"status":404,"error":"Not Found"}` when the client sends `Accept: application/json`. |
| routing.03 | `match "*path", via: :all` that raises `RecordNotFound` | Last entry of the table, every method, answers `{"error":"ResourceNotFound"}` with 404 | An unknown path and a verb with no route (`POST /topics/1/update`) both land here and look different from rule routing.02. |
| routing.04 | `member { post :update }` inside `resources` | `POST /topics/:id` is the update, next to `PATCH` and `PUT` | The route is `POST /topics/:id`, not `/topics/:id/update`. Read the route table with `rails routes` before you write the first path. |
| routing.05 | Default id segment `[^/.?]+` | Same pattern for path ids | A dot ends the id and starts the format. The port does not serve format suffixes (not covered, see MAPPING.md D12). |
| routing.06 | `params` merges query string, request body, then path parameters | One `buildParams(req)`: query, then body (JSON or form), then route keys, later wins | The same key in the body and the path takes the path value. |
| routing.07 | Rack query parser: `a[]=1&a[]=2` is an Array, `a[b]=c` a Hash | `qs` with the same limits; a repeated key keeps the last value | Probes send arrays and objects where strings belong. The handlers then see an Array. |
| routing.08 | Invalid JSON body | A parse error becomes 400 with the public page (`{"status":400,"error":"Bad Request"}` for JSON clients) | The `rescue_from` of the API controller does not see it: the error is raised before the controller runs. |
| routing.09 | `find(params[:id])` | Cast like ActiveRecord: `"3abc"` is 3, `"abc"` is 0, a blank string and out of range ids find nothing | A string id with trailing text still finds the row. |
| routing.10 | `public/404.html`, `public/500.html` | Copy the files into the port and serve them byte for byte | The pages are part of the observable contract when the client sends no `Accept` header. |

Evidence: [routes.ts](../../../examples/api-rails-to-express/port/src/routes.ts), [params.ts](../../../examples/api-rails-to-express/port/src/http/params.ts), [app.ts](../../../examples/api-rails-to-express/port/src/app.ts),
[the proof report](../../../examples/api-rails-to-express/results/rails-vs-express/report.html).
