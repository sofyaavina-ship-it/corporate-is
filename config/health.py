from django.db import connection
from django.http import JsonResponse

from config import __version__


def healthz(request):
    """Check that Django and its database respond."""
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
    return JsonResponse({"status": "ok", "version": __version__})
