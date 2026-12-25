from django.db import transaction

from .models import DeliveryAddress


@transaction.atomic
def save_delivery_address(address):
    has_another_primary = DeliveryAddress.objects.filter(
        user=address.user, is_primary=True
    ).exclude(pk=address.pk)
    if address.is_primary:
        DeliveryAddress.objects.filter(user=address.user, is_primary=True).exclude(
            pk=address.pk
        ).update(is_primary=False)
    elif not has_another_primary.exists():
        address.is_primary = True
    address.save()
    return address


@transaction.atomic
def set_primary_address(address):
    DeliveryAddress.objects.filter(user=address.user, is_primary=True).exclude(
        pk=address.pk
    ).update(is_primary=False)
    if not address.is_primary:
        address.is_primary = True
        address.save(update_fields=["is_primary"])


@transaction.atomic
def delete_delivery_address(address):
    user_id = address.user_id
    was_primary = address.is_primary
    address.delete()
    if was_primary:
        replacement = DeliveryAddress.objects.filter(user_id=user_id).order_by("pk").first()
        if replacement:
            replacement.is_primary = True
            replacement.save(update_fields=["is_primary"])
