from django.urls import path

from . import views

app_name = "orders"
urlpatterns = [
    path("checkout/", views.CheckoutView.as_view(), name="checkout"),
    path("addresses/", views.AddressListView.as_view(), name="address_list"),
    path("addresses/add/", views.AddressCreateView.as_view(), name="address_create"),
    path("addresses/<int:pk>/edit/", views.AddressUpdateView.as_view(), name="address_edit"),
    path("addresses/<int:pk>/primary/", views.address_set_primary, name="address_primary"),
    path("addresses/<int:pk>/delete/", views.address_delete, name="address_delete"),
    path("", views.OrderListView.as_view(), name="list"),
    path("<int:pk>/", views.OrderDetailView.as_view(), name="detail"),
    path("<int:pk>/cancel/", views.order_cancel, name="cancel"),
]
