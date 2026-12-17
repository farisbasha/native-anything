angular.module('app', ['ngRoute']).config(function ($routeProvider) {
  $routeProvider.when('/', { templateUrl: 'main.html' }).otherwise('/');
});
