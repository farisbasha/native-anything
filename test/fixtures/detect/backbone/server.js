// A small static and REST server next to the application's page (app/), as many Backbone applications of their time had.
var express = require("express");
var app = express();
app.use("/app/", express.static(__dirname + "/app"));
app.listen(4321);
