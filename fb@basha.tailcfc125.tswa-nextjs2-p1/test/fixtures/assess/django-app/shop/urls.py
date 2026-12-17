from django.urls import path
urlpatterns = [path('', views.index), path('cart/', views.cart), path('pay/', views.pay)]
