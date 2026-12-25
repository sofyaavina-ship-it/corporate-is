import tempfile
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.test import SimpleTestCase, TestCase
from django.utils import timezone
from rest_framework.test import APITestCase

from cart.models import Cart, CartItem
from catalog.models import Category, Product

from .models import Order, OrderStatusLog, PromoCode
from .services import OrderError, cancel_by_customer, change_status, place_order

User = get_user_model()


class OrderServiceTests(TestCase):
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
        cls.user = User.objects.create_user("buyer", password="password", email="buyer@example.com")

    def create_cart(self, quantity=2):
        cart, _ = Cart.objects.get_or_create(user=self.user)
        CartItem.objects.create(cart=cart, product=self.product, quantity=quantity)
        return cart

    def checkout(self, **overrides):
        values = {
            "user": self.user,
            "cart": self.create_cart(),
            "delivery_method": Order.Delivery.PICKUP,
            "full_name": "Покупатель",
            "phone": "8 (913) 000-00-00",
            "email": "buyer@example.com",
        }
        values.update(overrides)
        return place_order(**values)

    def test_order_snapshots_prices_decrements_stock_and_clears_cart(self):
        order = self.checkout()
        self.product.refresh_from_db()
        self.assertEqual(order.total, Decimal("2400.00"))
        self.assertEqual(order.items.get().product_name, "Клавиатура")
        self.assertEqual(order.items.get().price, Decimal("1200.00"))
        self.assertEqual(self.product.stock, 3)
        self.assertFalse(order.user.cart.items.exists())
        self.assertEqual(order.history.count(), 1)

    def test_courier_requires_address(self):
        with self.assertRaises(OrderError):
            self.checkout(delivery_method=Order.Delivery.COURIER)
        self.assertFalse(Order.objects.exists())

    def test_promo_code_applies_discount_and_increments_usage(self):
        promo = PromoCode.objects.create(
            code="spring",
            discount_percent=10,
            valid_from=timezone.now() - timedelta(days=1),
            valid_until=timezone.now() + timedelta(days=1),
            max_uses=1,
        )
        order = self.checkout(promo_code=" spring ")
        promo.refresh_from_db()
        self.assertEqual(order.discount, Decimal("240.00"))
        self.assertEqual(promo.used_count, 1)
        with self.assertRaises(OrderError):
            self.checkout(promo_code="SPRING")

    def test_cancellation_restores_stock_and_logs_status(self):
        order = self.checkout()
        order = cancel_by_customer(order, self.user)
        self.product.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CANCELLED)
        self.assertEqual(self.product.stock, 5)
        self.assertEqual(OrderStatusLog.objects.filter(order=order).count(), 2)

    def test_illegal_status_transition_is_rejected(self):
        order = self.checkout()
        with self.assertRaises(OrderError):
            change_status(order, Order.Status.DELIVERED, by=self.user)

    def test_status_workflow_requires_fresh_status_for_customer_cancel(self):
        order = self.checkout()
        stale = Order.objects.get(pk=order.pk)
        change_status(order, Order.Status.CONFIRMED, by=self.user)
        with self.assertRaises(OrderError):
            cancel_by_customer(stale, self.user)

    def test_email_failure_does_not_undo_order(self):
        from unittest.mock import patch

        with patch("orders.notifications.send_mail", side_effect=OSError("mail offline")):
            with self.assertLogs("orders.notifications", level="ERROR"):
                with self.captureOnCommitCallbacks(execute=True):
                    order = self.checkout()
        self.assertTrue(Order.objects.filter(pk=order.pk).exists())

    def test_customer_cannot_cancel_another_users_order(self):
        order = self.checkout()
        other = User.objects.create_user("other", password="password")
        with self.assertRaises(OrderError):
            cancel_by_customer(order, other)


class OrderApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        category = Category.objects.create(name="Книги", slug="api-books")
        cls.product = Product.objects.create(
            category=category,
            name="Чистый код",
            slug="api-clean-code",
            sku="API-BOOK-1",
            price=Decimal("1000.00"),
            stock=8,
        )
        cls.buyer = User.objects.create_user("order-buyer", password="pass12345")
        cls.other = User.objects.create_user("order-other", password="pass12345")
        cls.manager = User.objects.create_user("order-manager", password="pass12345", is_staff=True)
        call_command("setup_groups", verbosity=0)
        cls.manager.groups.add(Group.objects.get(name="Менеджеры магазина"))

    def buy(self, user=None):
        self.client.force_authenticate(user or self.buyer)
        self.client.post("/api/cart/items/", {"product": self.product.pk, "quantity": 1})
        response = self.client.post(
            "/api/orders/",
            {
                "full_name": "Покупатель",
                "phone": "8 (913) 000-00-00",
                "email": "buyer@example.com",
                "delivery_method": "pickup",
            },
        )
        self.assertEqual(response.status_code, 201, response.data)
        return response.data["id"]

    def test_anonymous_gets_401_and_catalog_stays_public(self):
        self.assertEqual(self.client.get("/api/orders/").status_code, 401)
        self.assertEqual(self.client.get("/api/catalog/products/").status_code, 200)

    def test_jwt_token_adds_to_cart_and_checks_courier_address(self):
        tokens = self.client.post(
            "/api/auth/token/", {"username": "order-buyer", "password": "pass12345"}
        ).data
        self.assertIn("refresh", tokens)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
        cart = self.client.post(
            "/api/cart/items/", {"product": self.product.pk, "quantity": 2}
        ).data
        self.assertEqual(cart["total"], "2000.00")
        invalid = self.client.post(
            "/api/orders/",
            {
                "full_name": "Покупатель",
                "phone": "8 (913) 000-00-00",
                "email": "buyer@example.com",
                "delivery_method": "courier",
            },
        )
        self.assertEqual(invalid.status_code, 400)
        created = self.client.post(
            "/api/orders/",
            {
                "full_name": "Покупатель",
                "phone": "8 (913) 000-00-00",
                "email": "buyer@example.com",
                "delivery_method": "courier",
                "address": "ул. Каменская, 56",
            },
        )
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.data["total"], "2500.00")
        self.assertEqual(created.data["phone"], "+79130000000")

    def test_api_rejects_invalid_phone(self):
        self.client.force_authenticate(self.buyer)
        self.client.post("/api/cart/items/", {"product": self.product.pk, "quantity": 1})
        response = self.client.post(
            "/api/orders/",
            {
                "full_name": "Покупатель",
                "phone": "123",
                "email": "buyer@example.com",
                "delivery_method": "pickup",
            },
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("phone", response.data)

    def test_customers_see_only_their_own_orders(self):
        own_id = self.buy(self.buyer)
        self.buy(self.other)
        self.client.force_authenticate(self.buyer)
        response = self.client.get("/api/orders/")
        self.assertEqual([order["id"] for order in response.data["results"]], [own_id])

    def test_only_manager_can_change_status_and_manager_sees_all(self):
        order_id = self.buy(self.buyer)
        url = f"/api/orders/{order_id}/status/"
        self.client.force_authenticate(self.buyer)
        self.assertEqual(self.client.post(url, {"status": "confirmed"}).status_code, 403)
        self.client.force_authenticate(self.manager)
        self.assertEqual(len(self.client.get("/api/orders/").data["results"]), 1)
        response = self.client.post(url, {"status": "confirmed", "comment": "Позвонили"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Order.objects.get(pk=order_id).status, Order.Status.CONFIRMED)
        self.assertEqual(self.client.post(url, {"status": "new"}).status_code, 400)

    def test_manager_cancellation_requires_comment(self):
        order_id = self.buy(self.buyer)
        self.client.force_authenticate(self.manager)
        response = self.client.post(f"/api/orders/{order_id}/status/", {"status": "cancelled"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("comment", response.data)
        response = self.client.post(
            f"/api/orders/{order_id}/status/", {"status": "cancelled", "comment": "Нет товара"}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "cancelled")

    def test_employee_api_requires_model_permissions(self):
        self.client.force_authenticate(self.buyer)
        self.assertEqual(self.client.get("/api/employees/").status_code, 403)


class SpaApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        category = Category.objects.create(name="Книги SPA", slug="spa-books")
        cls.book = Product.objects.create(
            category=category, name="Канбан", slug="spa-kanban", sku="SPA-1", price=990, stock=3
        )
        cls.hidden = Product.objects.create(
            category=category,
            name="Снят с продажи",
            slug="spa-hidden",
            sku="SPA-2",
            price=100,
            stock=5,
            is_active=False,
        )
        cls.buyer = User.objects.create_user("spa-buyer", password="pass12345")
        cls.manager = User.objects.create_user("spa-manager", password="pass12345", is_staff=True)
        call_command("setup_groups", verbosity=0)
        cls.manager.groups.add(Group.objects.get(name="Менеджеры магазина"))

    def test_registration_password_validation_and_token_login(self):
        weak = self.client.post(
            "/api/auth/register/",
            {"username": "spa-new", "email": "new@example.com", "password": "123"},
        )
        self.assertEqual(weak.status_code, 400)
        self.assertIn("password", weak.data)
        response = self.client.post(
            "/api/auth/register/",
            {"username": "spa-new", "email": "new@example.com", "password": "DjangoReact2026!"},
        )
        self.assertEqual(response.status_code, 201)
        self.assertNotIn("password", response.data)
        self.assertEqual(
            self.client.post(
                "/api/auth/token/", {"username": "spa-new", "password": "DjangoReact2026!"}
            ).status_code,
            200,
        )

    def test_me_reports_manager_permission(self):
        self.client.force_authenticate(self.buyer)
        self.assertFalse(self.client.get("/api/auth/me/").data["is_manager"])
        self.client.force_authenticate(self.manager)
        self.assertTrue(self.client.get("/api/auth/me/").data["is_manager"])

    def test_merge_skips_inactive_products_and_caps_stock(self):
        self.client.force_authenticate(self.buyer)
        self.client.post("/api/cart/items/", {"product": self.book.pk, "quantity": 2})
        response = self.client.post(
            "/api/cart/merge/",
            {
                "items": [
                    {"product": self.book.pk, "quantity": 2},
                    {"product": self.hidden.pk, "quantity": 1},
                ]
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["items"]), 1)
        self.assertEqual(response.data["items"][0]["quantity"], 3)
        self.assertEqual(response.data["items"][0]["slug"], self.book.slug)

    def test_checkout_without_delivery_method_is_400(self):
        self.client.force_authenticate(self.buyer)
        self.client.post("/api/cart/items/", {"product": self.book.pk})
        response = self.client.post(
            "/api/orders/",
            {"full_name": "Анна", "phone": "+7 913 000-00-00", "email": "a@example.com"},
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("delivery_method", response.data)

    def test_allowed_transitions_are_derived_from_manager_permission(self):
        self.client.force_authenticate(self.buyer)
        self.client.post("/api/cart/items/", {"product": self.book.pk})
        order = self.client.post(
            "/api/orders/",
            {
                "full_name": "Анна",
                "phone": "+7 913 000-00-00",
                "email": "a@example.com",
                "delivery_method": "pickup",
            },
        ).data
        self.assertEqual(order["allowed_transitions"], [])
        self.assertTrue(order["can_cancel"])
        self.client.force_authenticate(self.manager)
        detail = self.client.get(f"/api/orders/{order['id']}/").data
        self.assertEqual(detail["allowed_transitions"], ["cancelled", "confirmed"])
        self.assertFalse(detail["can_cancel"])


class SchemaContractTests(SimpleTestCase):
    def test_schema_has_no_warnings_or_errors(self):
        with tempfile.NamedTemporaryFile(suffix=".yml") as schema:
            call_command(
                "spectacular", "--validate", "--fail-on-warn", "--file", schema.name, verbosity=0
            )
