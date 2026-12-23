"""Exercise the API against an isolated in-memory database."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from config import settings as project_settings
from django.conf import settings

values = {k: v for k, v in vars(project_settings).items() if k.isupper()}
values["DATABASES"] = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}}
settings.configure(**values)

import django
django.setup()

from django.core.management import call_command
from django.test import Client

call_command("migrate", verbosity=0)
client = Client(HTTP_HOST="localhost")


def request(method, path, expected, data=None):
    kwargs = {"content_type": "application/json"}
    if data is not None:
        kwargs["data"] = json.dumps(data, ensure_ascii=False)
    response = getattr(client, method.lower())(path, **kwargs)
    print(f"{method} {path} -> {response.status_code}")
    if response.content:
        print(response.content.decode("utf-8"))
    if response.status_code != expected:
        raise RuntimeError(f"Expected {expected}, got {response.status_code}")
    return response.json() if response.content else None


print("API verification. Database: isolated SQLite in memory.")
department = request("POST", "/api/departments/", 201, {"name": "Продажи", "description": "Отдел продаж"})
department_url = f"/api/departments/{department['id']}/"
request("GET", "/api/departments/", 200)
request("GET", department_url, 200)
request("PATCH", department_url, 200, {"description": "Отдел CRM"})
employee = request("POST", "/api/employees/", 201, {
    "full_name": "Анна Иванова", "position": "Менеджер",
    "hired_at": "2026-09-15", "department": department["id"],
})
employee_url = f"/api/employees/{employee['id']}/"
request("GET", "/api/employees/", 200)
request("GET", employee_url, 200)
request("PATCH", employee_url, 200, {"position": "Ведущий менеджер"})
request("DELETE", employee_url, 204)
request("DELETE", department_url, 204)
