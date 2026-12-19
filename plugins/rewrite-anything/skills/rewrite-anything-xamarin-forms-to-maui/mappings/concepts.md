---
when: phase=port|fix, mode=app
level: should
check: review
evidence: examples/xappy-maui/original/original.patch (route hook), android-proof run 50398054602 (every link reached its screen)
---
# Xamarin.Forms to .NET MAUI: concepts

Shell routes and launch links. More areas (renderers and handlers, resources, toolkit) follow from the port log.

## Routing

| id | Xamarin.Forms | .NET MAUI | Why |
|---|---|---|---|
| routing.01 | `Routing.RegisterRoute("todo", typeof(ItemsPage))` and `Shell.Current.GoToAsync("todo")` | the same calls in `Microsoft.Maui.Controls`; keep every route name and query key | the proof opens both apps with the same link; a renamed route or query key opens another page |
