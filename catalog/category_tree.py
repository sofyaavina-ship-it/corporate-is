"""Load and cache the category tree once per request."""

from .models import Category


def category_data_for_request(request):
    """Return roots, categories by slug, and descendant IDs without N+1 queries."""
    cached = getattr(request, "_catalog_category_data", None)
    if cached is not None:
        return cached

    roots = list(Category.objects.filter(parent__isnull=True).order_by("name"))
    all_categories = list(Category.objects.all().order_by("name"))
    children_by_parent = {}
    by_slug = {}
    by_id = {}
    for category in all_categories:
        by_slug[category.slug] = category
        by_id[category.pk] = category
        if category.parent_id is not None:
            children_by_parent.setdefault(category.parent_id, []).append(category)

    for category in all_categories:
        category._prefetched_objects_cache = {"children": children_by_parent.get(category.pk, [])}
    for root in roots:
        root._prefetched_objects_cache = {"children": children_by_parent.get(root.pk, [])}

    descendants_by_id = {}
    for category in all_categories:
        descendant_ids = []
        pending = list(children_by_parent.get(category.pk, []))
        while pending:
            child = pending.pop()
            if child.pk in descendant_ids or child.pk == category.pk:
                continue
            descendant_ids.append(child.pk)
            pending.extend(children_by_parent.get(child.pk, []))
        descendants_by_id[category.pk] = [category.pk, *descendant_ids]

    cached = (roots, by_slug, descendants_by_id)
    request._catalog_category_data = cached
    return cached
