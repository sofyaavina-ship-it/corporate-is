from django.urls import path
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import OpenApiParameter, OpenApiTypes, extend_schema
from rest_framework import permissions, serializers, status, viewsets
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.routers import DefaultRouter
from rest_framework.views import APIView

from .filters import ProductFilter
from .models import Category, Product, Review
from .serializers import (
    CategorySerializer,
    ProductSerializer,
    ReviewSerializer,
    SuggestionsSerializer,
)


class CatalogPagination(PageNumberPagination):
    page_size = 20


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Category.objects.select_related("parent")
    serializer_class = CategorySerializer
    lookup_field = "slug"
    pagination_class = None
    permission_classes = [permissions.AllowAny]


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ProductSerializer
    pagination_class = CatalogPagination
    permission_classes = [permissions.AllowAny]
    lookup_field = "slug"
    filter_backends = [DjangoFilterBackend]
    filterset_class = ProductFilter

    def get_queryset(self):
        return (
            Product.objects.active()
            .select_related("category__parent")
            .with_rating()
            .order_by("-created_at")
        )


class ProductReviewsView(APIView):
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_product(self, slug):
        return Product.objects.active().filter(slug=slug).first()

    @extend_schema(
        operation_id="catalog_product_reviews_list", responses=ReviewSerializer(many=True)
    )
    def get(self, request, slug):
        product = self.get_product(slug)
        if product is None:
            return Response(status=status.HTTP_404_NOT_FOUND)
        reviews = product.reviews.filter(is_published=True).select_related("author")
        return Response(ReviewSerializer(reviews, many=True).data)

    @extend_schema(
        operation_id="catalog_product_reviews_create",
        request=ReviewSerializer,
        responses={201: ReviewSerializer},
    )
    def post(self, request, slug):
        product = self.get_product(slug)
        if product is None:
            return Response(status=status.HTTP_404_NOT_FOUND)
        serializer = ReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if Review.objects.filter(product=product, author=request.user).exists():
            raise serializers.ValidationError("Вы уже оставили отзыв на этот товар.")
        serializer.save(product=product, author=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


router = DefaultRouter()
router.register("categories", CategoryViewSet)
router.register("products", ProductViewSet, basename="product")


class CatalogSuggestionView(APIView):
    permission_classes = [permissions.AllowAny]

    @extend_schema(
        parameters=[OpenApiParameter("q", OpenApiTypes.STR, OpenApiParameter.QUERY, required=True)],
        responses=SuggestionsSerializer,
    )
    def get(self, request):
        query = request.query_params.get("q", "").strip()
        suggestions = Product.objects.active().similar_to(query)[:5] if query else []
        return Response(
            {
                "suggestions": [
                    {"slug": product.slug, "name": product.name} for product in suggestions
                ]
            }
        )


urlpatterns = [
    path("suggest/", CatalogSuggestionView.as_view(), name="suggest"),
    path("products/<slug:slug>/reviews/", ProductReviewsView.as_view(), name="product-reviews"),
    *router.urls,
]
