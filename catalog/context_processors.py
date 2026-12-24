from .category_tree import category_data_for_request


def categories(request):
    """Дерево категорий для меню на каждой странице."""
    roots, categories_by_slug, _ = category_data_for_request(request)
    slug = request.GET.get("category")
    return {
        "menu_categories": roots,
        "current_category": categories_by_slug.get(slug),
    }
