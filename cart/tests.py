from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APITestCase

from catalog.models import Category, Product

from .models import Cart, CartItem
from .services import CART_SESSION_KEY, add_to_cart

User = get_user_model()


class CartTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        category = Category.objects.create(name="Техника", slug="tech")
        cls.product = Product.objects.create(
            category=category,
            name="Клавиатура",
            slug="keyboard",
            sku="KB-1",
            price=Decimal("1200.00"),
            stock=5,
        )
        cls.user = User.objects.create_user("buyer", password="password")

    def test_guest_cart_is_created_only_on_request(self):
        self.client.get(reverse("cart:detail"))
        self.assertFalse(Cart.objects.exists())

    def test_add_combines_quantity_and_caps_at_stock(self):
        cart = Cart.objects.create()
        self.assertEqual(add_to_cart(cart, self.product, 3), 3)
        self.assertEqual(add_to_cart(cart, self.product, 5), 5)
        self.assertEqual(cart.items.get(product=self.product).quantity, 5)

    def test_cart_update_zero_removes_item(self):
        cart = Cart.objects.create()
        CartItem.objects.create(cart=cart, product=self.product, quantity=2)
        session = self.client.session
        session[CART_SESSION_KEY] = cart.pk
        session.save()
        response = self.client.post(reverse("cart:update", args=[self.product.pk]), {"quantity": 0})
        self.assertRedirects(response, reverse("cart:detail"))
        self.assertFalse(CartItem.objects.filter(cart=cart).exists())

    def test_guest_cart_merges_when_user_logs_in(self):
        cart = Cart.objects.create()
        CartItem.objects.create(cart=cart, product=self.product, quantity=2)
        session = self.client.session
        session[CART_SESSION_KEY] = cart.pk
        session.save()
        self.client.post(reverse("login"), {"username": "buyer", "password": "password"})
        self.assertFalse(Cart.objects.filter(pk=cart.pk).exists())
        self.assertEqual(
            Cart.objects.get(user=self.user).items.get(product=self.product).quantity, 2
        )

    def test_product_detail_adds_to_cart(self):
        response = self.client.post(
            reverse("cart:add", args=[self.product.pk]),
            {"quantity": 2, "next": self.product.get_absolute_url()},
        )
        self.assertRedirects(response, self.product.get_absolute_url())
        self.assertEqual(CartItem.objects.get().quantity, 2)


class CartApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        category = Category.objects.create(name="Техника", slug="api-tech")
        cls.product = Product.objects.create(
            category=category,
            name="Мышь",
            slug="api-mouse",
            sku="API-MOUSE",
            price=Decimal("500.00"),
            stock=3,
        )
        cls.user = User.objects.create_user("api-buyer", password="pass12345")

    def test_anonymous_cart_requires_authentication(self):
        self.assertEqual(self.client.get("/api/cart/").status_code, 401)

    def test_authenticated_user_adds_and_updates_cart_item(self):
        self.client.force_authenticate(self.user)
        response = self.client.post("/api/cart/items/", {"product": self.product.pk, "quantity": 2})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["total"], "1000.00")
        response = self.client.patch(f"/api/cart/items/{self.product.pk}/", {"quantity": 20})
        self.assertEqual(response.data["count"], 3)

    def test_cart_delete_removes_product(self):
        self.client.force_authenticate(self.user)
        self.client.post("/api/cart/items/", {"product": self.product.pk, "quantity": 1})
        response = self.client.delete(f"/api/cart/items/{self.product.pk}/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 0)
