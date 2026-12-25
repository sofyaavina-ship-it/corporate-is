from django import forms

from .models import DeliveryAddress, Order
from .services import OrderError, get_valid_promo
from .validators import normalize_phone


class DeliveryAddressForm(forms.ModelForm):
    class Meta:
        model = DeliveryAddress
        fields = ["label", "city", "street", "house", "apartment", "courier_note", "is_primary"]


class CheckoutForm(forms.ModelForm):
    promo_code = forms.CharField(label="Промокод", max_length=30, required=False)
    saved_address = forms.ModelChoiceField(
        label="Сохранённый адрес",
        queryset=DeliveryAddress.objects.none(),
        required=False,
        empty_label="Указать адрес вручную",
    )

    class Meta:
        model = Order
        fields = ["full_name", "phone", "email", "delivery_method", "address", "comment"]
        widgets = {"comment": forms.Textarea(attrs={"rows": 2})}

    def __init__(self, *args, user=None, **kwargs):
        super().__init__(*args, **kwargs)
        self.user = user
        if user is not None and user.is_authenticated:
            addresses = DeliveryAddress.objects.filter(user=user)
            self.fields["saved_address"].queryset = addresses
            primary = addresses.filter(is_primary=True).first()
            if primary:
                self.initial.setdefault("saved_address", primary.pk)

    def clean_phone(self):
        return normalize_phone(self.cleaned_data["phone"])

    def clean_promo_code(self):
        code = self.cleaned_data["promo_code"].strip()
        if code:
            try:
                get_valid_promo(code)
            except OrderError as error:
                raise forms.ValidationError(str(error)) from error
        return code

    def clean(self):
        cleaned = super().clean()
        saved_address = cleaned.get("saved_address")
        if saved_address:
            cleaned["address"] = saved_address.formatted_address()
        if cleaned.get("delivery_method") == Order.Delivery.COURIER and not cleaned.get("address"):
            self.add_error("address", "Для доставки курьером укажите адрес.")
        return cleaned
