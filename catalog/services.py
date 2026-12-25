from .models import Product

COMPARISON_SESSION_KEY = "comparison_product_ids"
MAX_COMPARISON_PRODUCTS = 4


class ComparisonError(Exception):
    """The selected product cannot be added to the current comparison."""


def _top_level_category_id(product):
    category = product.category
    while category.parent_id:
        category = category.parent
    return category.pk


def comparison_ids(session):
    ids = session.get(COMPARISON_SESSION_KEY, [])
    return [int(value) for value in ids if str(value).isdigit()]


def add_product_to_comparison(session, product):
    if not product.is_active:
        raise ComparisonError("Снятый с продажи товар нельзя добавить к сравнению.")
    ids = comparison_ids(session)
    if product.pk in ids:
        return ids
    if len(ids) >= MAX_COMPARISON_PRODUCTS:
        raise ComparisonError("В сравнении может быть не больше четырёх товаров.")
    selected = list(Product.objects.filter(pk__in=ids).select_related("category__parent"))
    if selected and any(
        _top_level_category_id(item) != _top_level_category_id(product) for item in selected
    ):
        raise ComparisonError("Сравнивать можно товары из одной категории верхнего уровня.")
    ids.append(product.pk)
    session[COMPARISON_SESSION_KEY] = ids
    session.modified = True
    return ids


def remove_product_from_comparison(session, product_id):
    ids = [value for value in comparison_ids(session) if value != int(product_id)]
    if ids:
        session[COMPARISON_SESSION_KEY] = ids
    else:
        session.pop(COMPARISON_SESSION_KEY, None)
    session.modified = True
    return ids


def comparison_rows(products):
    specs = sorted({key for product in products for key in (product.specifications or {})})
    rows = [
        ("Цена", [f"{product.price:.2f} ₽" for product in products]),
        (
            "Скидка",
            [f"{product.discount_percent}%" if product.old_price else "—" for product in products],
        ),
        (
            "Рейтинг",
            [
                f"{product.rating:.1f}" if product.rating is not None else "Нет отзывов"
                for product in products
            ],
        ),
        (
            "Наличие",
            [
                f"В наличии: {product.stock}" if product.stock else "Нет в наличии"
                for product in products
            ],
        ),
    ]
    rows.extend(
        (key, [str(product.specifications.get(key, "—")) for product in products]) for key in specs
    )
    return [
        {"label": label, "values": values, "differs": len(set(values)) > 1}
        for label, values in rows
    ]
