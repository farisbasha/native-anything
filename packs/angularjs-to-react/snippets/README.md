# Snippets

The flow file and the capture and compare loop are the same as in [vue-to-react](../../vue-to-react/snippets/README.md). AngularJS
apps usually use hash addresses, so a state starts at `/#/...`, and behaviour that listens to keys needs real key events:

```json
{
  "start": "/",
  "states": [
    { "name": "article", "start": "/#/article/sample-article" },
    {
      "name": "editor-tags",
      "start": "/#/editor/",
      "actions": [
        { "keys": { "selector": "input[placeholder='Enter tags']", "text": "dragons" } },
        { "press": "Enter" }
      ]
    }
  ]
}
```

The whole flow of the proof is [examples/conduit/flow.json](../examples/conduit/flow.json).
