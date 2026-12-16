# Snippets

The only code in this pack besides `examples/`. The flow file and the capture and compare loop are the same as in
[vue-to-react](../../vue-to-react/snippets/README.md). Angular uses path routing by default, so states start at a path:

```json
{
  "start": "/",
  "states": [
    { "name": "home" },
    { "name": "article", "start": "/article/sample-article" },
    { "name": "login", "start": "/login" }
  ]
}
```

A state that needs a route the server does not know (a client-side path) works because the capture serves a built folder with a
fallback to `index.html`. If you capture from a running dev server instead, enable its history fallback.
