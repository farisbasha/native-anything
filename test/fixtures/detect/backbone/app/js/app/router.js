var Router = Backbone.Router.extend({
  routes: { "": "notes", "note/:id/:action": "note" }
});
