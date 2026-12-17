# Snippets

The flow file and the capture and compare loop are the same as in [vue-to-react](../../vue-to-react/snippets/README.md). jQuery
applications are often several pages linked by forms and `location.href`, and they animate with `fadeIn`:

```json
{
  "clock": "running",
  "states": [
    { "name": "dashboard-signed-out", "start": "/dashboard.html" },
    {
      "name": "create-open",
      "start": "/signin.html",
      "actions": [
        { "type": { "selector": "#username", "text": "adaadmin" } },
        { "type": { "selector": "#password", "text": "secret1" } },
        { "click": "#signinForm input[type=submit]" },
        { "wait": 600 },
        { "click": "#job_registration_btn" },
        { "wait": 900 }
      ]
    }
  ]
}
```

`"clock": "running"` lets jQuery's `fadeIn` and `fadeOut` finish; the `wait` gives them the time. A click that loads another page is
followed to it.

The whole flow of the proof is [examples/job-listing/flow.json](../examples/job-listing/flow.json).
