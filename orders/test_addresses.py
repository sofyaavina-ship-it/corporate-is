from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.urls import reverse

from .address_services import delete_delivery_address, save_delivery_address, set_primary_address
from .forms import CheckoutForm
from .models import DeliveryAddress, Order

User = get_user_model()


class DeliveryAddressTests(TestCase):
    def setUp(self):
        self.buyer = User.objects.create_user("address-buyer", password="pass12345")
        self.other = User.objects.create_user("address-other", password="pass12345")

    def make_address(self, user=None, **values):
        data = {
            "label": "Дом",
            "city": "Новосибирск",
            "street": "Ленина",
            "house": "10",
            "apartment": "5",
            "courier_note": "Подъезд со двора",
            "is_primary": False,
        }
        data.update(values)
        return save_delivery_address(DeliveryAddress(user=user or self.buyer, **data))

    def test_user_has_one_primary_address_and_can_change_it(self):
        first = self.make_address()
        second = self.make_address(label="Работа", is_primary=True)
        first.refresh_from_db()
        self.assertFalse(first.is_primary)
        self.assertTrue(second.is_primary)
        set_primary_address(first)
        first.refresh_from_db()
        second.refresh_from_db()
        self.assertTrue(first.is_primary)
        self.assertFalse(second.is_primary)

    def test_database_constraint_rejects_a_second_primary_address(self):
        self.make_address(is_primary=True)
        with self.assertRaises(IntegrityError), transaction.atomic():
            DeliveryAddress.objects.create(
                user=self.buyer,
                label="Работа",
                city="Новосибирск",
                street="Пушкина",
                house="3",
                is_primary=True,
            )

    def test_deleting_primary_promotes_another_address(self):
        first = self.make_address()
        second = self.make_address(label="Работа")
        delete_delivery_address(first)
        second.refresh_from_db()
        self.assertTrue(second.is_primary)

    def test_checkout_prefills_primary_and_copies_address_as_snapshot(self):
        address = self.make_address()
        form = CheckoutForm(
            data={
                "full_name": "Покупатель",
                "phone": "8 (913) 123-45-67",
                "email": "buyer@example.com",
                "delivery_method": Order.Delivery.COURIER,
                "saved_address": address.pk,
            },
            user=self.buyer,
        )
        self.assertEqual(form.initial["saved_address"], address.pk)
        self.assertTrue(form.is_valid(), form.errors)
        snapshot = form.cleaned_data["address"]
        self.assertEqual(
            snapshot, "Новосибирск, Ленина, д. 10, кв. 5, Комментарий: Подъезд со двора"
        )
        order = Order.objects.create(
            user=self.buyer,
            full_name=form.cleaned_data["full_name"],
            phone=form.cleaned_data["phone"],
            email=form.cleaned_data["email"],
            delivery_method=Order.Delivery.COURIER,
            address=snapshot,
            subtotal=Decimal("100.00"),
            discount=Decimal("0"),
            delivery_cost=Decimal("500.00"),
            total=Decimal("600.00"),
        )
        address.street = "Пушкина"
        save_delivery_address(address)
        order.refresh_from_db()
        self.assertEqual(order.address, snapshot)

    def test_checkout_cannot_select_another_users_address(self):
        foreign = self.make_address(user=self.other)
        form = CheckoutForm(
            data={
                "full_name": "Покупатель",
                "phone": "8 (913) 123-45-67",
                "email": "buyer@example.com",
                "delivery_method": Order.Delivery.COURIER,
                "saved_address": foreign.pk,
            },
            user=self.buyer,
        )
        self.assertFalse(form.is_valid())
        self.assertIn("saved_address", form.errors)

    def test_customer_cannot_open_or_change_another_users_address(self):
        foreign = self.make_address(user=self.other)
        self.client.force_login(self.buyer)
        response = self.client.get(reverse("orders:address_edit", args=[foreign.pk]))
        self.assertEqual(response.status_code, 404)
        response = self.client.post(reverse("orders:address_primary", args=[foreign.pk]))
        self.assertEqual(response.status_code, 404)
