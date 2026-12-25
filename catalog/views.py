from django.contrib import messages
from django.contrib.auth.mixins import LoginRequiredMixin
from django.shortcuts import get_object_or_404, redirect
from django.utils.http import url_has_allowed_host_and_scheme
from django.views import View
from django.views.generic import DetailView, ListView, TemplateView

from .category_tree import category_data_for_request
from .filters import ProductFilter
from .forms import ReviewForm
from .models import Product, Review
from .services import (
    ComparisonError,
    add_product_to_comparison,
    comparison_ids,
    comparison_rows,
    remove_product_from_comparison,
)


class ProductListView(ListView):
    template_name = "catalog/product_list.html"
    context_object_name = "products"
    paginate_by = 12

    def get_queryset(self):
        queryset = (
            Product.objects.active()
            .select_related("category")
            .with_rating()
            .order_by("-created_at")  # Meta.ordering не действует на запросы с GROUP BY
        )
        self.filterset = ProductFilter(self.request.GET, queryset=queryset, request=self.request)
        return self.filterset.qs

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context["filter"] = self.filterset
        _, categories_by_slug, _ = category_data_for_request(self.request)
        slug = self.request.GET.get("category")
        context["current_category"] = categories_by_slug.get(slug)
        query = self.request.GET.get("q", "").strip()
        if query and not context["page_obj"].object_list:
            context["suggestions"] = Product.objects.active().similar_to(query)[:5]
        return context


class ProductDetailView(DetailView):
    template_name = "catalog/product_detail.html"
    context_object_name = "product"

    def get_queryset(self):
        return Product.objects.active().select_related("category__parent").with_rating()

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        user = self.request.user
        context["reviews"] = self.object.reviews.filter(is_published=True).select_related("author")
        context["can_review"] = (
            user.is_authenticated and not self.object.reviews.filter(author=user).exists()
        )
        context["review_form"] = ReviewForm()
        return context


class ReviewCreateView(LoginRequiredMixin, View):
    def post(self, request, slug):
        product = get_object_or_404(Product.objects.active(), slug=slug)
        if Review.objects.filter(product=product, author=request.user).exists():
            messages.error(request, "Вы уже оставили отзыв на этот товар.")
            return redirect(product)
        form = ReviewForm(request.POST)
        if form.is_valid():
            form.instance.product = product
            form.instance.author = request.user
            form.save()
            messages.success(request, "Спасибо за отзыв!")
        else:
            messages.error(request, "Отзыв не сохранён: проверьте оценку и текст.")
        return redirect(product)


class ComparisonView(TemplateView):
    template_name = "catalog/comparison.html"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        ids = comparison_ids(self.request.session)
        products = list(
            Product.objects.active()
            .filter(pk__in=ids)
            .select_related("category")
            .with_rating()
            .order_by("pk")
        )
        context["products"] = products
        context["rows"] = comparison_rows(products)
        return context


class AddComparisonView(View):
    def post(self, request, pk):
        product = get_object_or_404(Product.objects.select_related("category"), pk=pk)
        try:
            add_product_to_comparison(request.session, product)
            messages.success(request, f"«{product.name}» добавлен к сравнению.")
        except ComparisonError as error:
            messages.error(request, str(error))
        destination = request.POST.get("next", "")
        if not url_has_allowed_host_and_scheme(
            destination, allowed_hosts={request.get_host()}, require_https=request.is_secure()
        ):
            destination = "catalog:compare"
        return redirect(destination)


class RemoveComparisonView(View):
    def post(self, request, pk):
        remove_product_from_comparison(request.session, pk)
        return redirect("catalog:compare")
