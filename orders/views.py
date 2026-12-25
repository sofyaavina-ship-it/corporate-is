from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.contrib.auth.mixins import LoginRequiredMixin
from django.shortcuts import get_object_or_404, redirect
from django.urls import reverse_lazy
from django.views.decorators.http import require_POST
from django.views.generic import CreateView, DetailView, FormView, ListView, UpdateView

from cart.services import get_cart

from .address_services import delete_delivery_address, save_delivery_address, set_primary_address
from .forms import CheckoutForm, DeliveryAddressForm
from .models import DeliveryAddress, Order
from .services import OrderError, cancel_by_customer, place_order


class CheckoutView(LoginRequiredMixin, FormView):
    form_class = CheckoutForm
    template_name = "orders/checkout.html"

    def get_form_kwargs(self):
        kwargs = super().get_form_kwargs()
        kwargs["user"] = self.request.user
        return kwargs

    def dispatch(self, request, *args, **kwargs):
        if request.user.is_authenticated:
            self.cart = get_cart(request)
            if self.cart is None or not self.cart.items.exists():
                messages.info(request, "Корзина пуста.")
                return redirect("cart:detail")
        return super().dispatch(request, *args, **kwargs)

    def get_initial(self):
        user = self.request.user
        return {"full_name": user.get_full_name(), "email": user.email, "phone": user.phone}

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context["items"] = self.cart.items.select_related("product")
        return context

    def form_valid(self, form):
        try:
            data = form.cleaned_data.copy()
            data.pop("saved_address", None)
            order = place_order(user=self.request.user, cart=self.cart, **data)
        except OrderError as error:
            form.add_error(None, str(error))
            return self.form_invalid(form)
        messages.success(self.request, f"Заказ №{order.pk} оформлен. Письмо отправлено на почту.")
        return redirect(order)


class AddressListView(LoginRequiredMixin, ListView):
    template_name = "orders/address_list.html"
    context_object_name = "addresses"

    def get_queryset(self):
        return DeliveryAddress.objects.filter(user=self.request.user)


class AddressCreateView(LoginRequiredMixin, CreateView):
    form_class = DeliveryAddressForm
    template_name = "orders/address_form.html"
    success_url = reverse_lazy("orders:address_list")

    def form_valid(self, form):
        form.instance.user = self.request.user
        save_delivery_address(form.instance)
        self.object = form.instance
        messages.success(self.request, "Адрес сохранён.")
        return redirect(self.get_success_url())


class AddressUpdateView(LoginRequiredMixin, UpdateView):
    form_class = DeliveryAddressForm
    template_name = "orders/address_form.html"
    success_url = reverse_lazy("orders:address_list")

    def get_queryset(self):
        return DeliveryAddress.objects.filter(user=self.request.user)

    def form_valid(self, form):
        save_delivery_address(form.instance)
        self.object = form.instance
        messages.success(self.request, "Адрес обновлён.")
        return redirect(self.get_success_url())


@login_required
@require_POST
def address_set_primary(request, pk):
    address = get_object_or_404(DeliveryAddress, pk=pk, user=request.user)
    set_primary_address(address)
    return redirect("orders:address_list")


@login_required
@require_POST
def address_delete(request, pk):
    address = get_object_or_404(DeliveryAddress, pk=pk, user=request.user)
    delete_delivery_address(address)
    messages.success(request, "Адрес удалён.")
    return redirect("orders:address_list")


class OrderListView(LoginRequiredMixin, ListView):
    template_name = "orders/order_list.html"
    context_object_name = "orders"
    paginate_by = 10

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user)


class OrderDetailView(LoginRequiredMixin, DetailView):
    template_name = "orders/order_detail.html"
    context_object_name = "order"

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related("items", "history")


@login_required
@require_POST
def order_cancel(request, pk):
    order = get_object_or_404(Order, pk=pk, user=request.user)
    try:
        cancel_by_customer(order, request.user)
    except OrderError as error:
        messages.error(request, str(error))
    else:
        messages.success(request, f"Заказ №{order.pk} отменён.")
    return redirect(order)
