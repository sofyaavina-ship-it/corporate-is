"""Measure related department lookups for the employee list."""

import re
import sys
from importlib import import_module
from pathlib import Path

import django
from django.conf import settings
from django.core.management import call_command
from django.db import connection
from django.test.utils import CaptureQueriesContext

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

project_settings = import_module("config.settings.dev")

values = {k: v for k, v in vars(project_settings).items() if k.isupper()}
values["DATABASES"] = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}}
settings.configure(**values)
django.setup()

models = import_module("employees.models")
serializers = import_module("employees.serializers")
Department = models.Department
Employee = models.Employee
EmployeeSerializer = serializers.EmployeeSerializer

call_command("migrate", verbosity=0)
departments = [Department.objects.create(name=f"Отдел {i}") for i in range(1, 11)]
Employee.objects.bulk_create(
    [
        Employee(
            full_name=f"Сотрудник {i}",
            position="Специалист",
            hired_at="2026-01-15",
            department=department,
        )
        for i, department in enumerate(departments, 1)
    ]
)

with CaptureQueriesContext(connection) as before:
    old_data = EmployeeSerializer(Employee.objects.order_by("id"), many=True).data
with CaptureQueriesContext(connection) as after:
    new_data = EmployeeSerializer(
        Employee.objects.select_related("department").order_by("id"), many=True
    ).data
assert old_data == new_data
print(f"Employees: {len(new_data)}")
for label, queries in (("Without select_related", before), ("With select_related", after)):
    sql = [query["sql"] for query in queries]
    normalized = [re.sub(r"\b\d+\b", "?", statement) for statement in sql]
    print(f"{label}: {len(sql)} SQL queries")
    print(f"  Exact duplicates: {len(sql) - len(set(sql))}")
    print(f"  Repeated patterns: {len(normalized) - len(set(normalized))}")
