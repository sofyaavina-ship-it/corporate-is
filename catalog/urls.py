from django.urls import path

from . import views

app_name = "catalog"

urlpatterns = [
    path("compare/", views.ComparisonView.as_view(), name="compare"),
    path("compare/<int:pk>/add/", views.AddComparisonView.as_view(), name="compare_add"),
    path("compare/<int:pk>/remove/", views.RemoveComparisonView.as_view(), name="compare_remove"),
    path("", views.ProductListView.as_view(), name="product_list"),
    path("product/<slug:slug>/", views.ProductDetailView.as_view(), name="product_detail"),
    path("product/<slug:slug>/review/", views.ReviewCreateView.as_view(), name="review_create"),
]
