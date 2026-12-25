from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone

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
            "phone": "+79130000000",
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
