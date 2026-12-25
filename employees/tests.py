from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from config import __version__

from .models import Department, Employee


class DepartmentRelationTests(TestCase):
    def test_deleting_department_preserves_employee(self):
        department = Department.objects.create(name="Продажи")
        employee = Employee.objects.create(
            full_name="Анна Иванова",
            position="Менеджер",
            hired_at="2026-09-15",
            department=department,
        )
        self.assertEqual(list(department.employees.all()), [employee])
        department.delete()
        employee.refresh_from_db()
        self.assertIsNone(employee.department)


class ApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_superuser("api-admin", password="pass12345")
        self.client.force_authenticate(self.user)

    def test_healthz_reports_the_application_version(self):
        response = self.client.get("/healthz/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok", "version": __version__})

    def test_department_and_employee_crud(self):
        department = self.client.post(
            "/api/departments/", {"name": "Продажи", "description": "Отдел продаж"}, format="json"
        )
        self.assertEqual(department.status_code, 201)
        department_url = f"/api/departments/{department.data['id']}/"
        self.assertEqual(self.client.get("/api/departments/").status_code, 200)
        self.assertEqual(self.client.get(department_url).status_code, 200)
        self.assertEqual(
            self.client.patch(
                department_url, {"description": "Отдел CRM"}, format="json"
            ).status_code,
            200,
        )
        employee = self.client.post(
            "/api/employees/",
            {
                "full_name": "Анна Иванова",
                "position": "Менеджер",
                "hired_at": "2026-09-15",
                "department": department.data["id"],
            },
            format="json",
        )
        self.assertEqual(employee.status_code, 201)
        employee_url = f"/api/employees/{employee.data['id']}/"
        self.assertEqual(self.client.get("/api/employees/").status_code, 200)
        self.assertEqual(self.client.get(employee_url).status_code, 200)
        self.assertEqual(
            self.client.patch(
                employee_url, {"position": "Ведущий менеджер"}, format="json"
            ).status_code,
            200,
        )
        self.assertEqual(self.client.delete(employee_url).status_code, 204)
        self.assertEqual(self.client.delete(department_url).status_code, 204)


class EmployeeQueryTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        user = get_user_model().objects.create_superuser("query-admin", password="pass12345")
        self.client.force_authenticate(user)

    def test_employee_changes_are_logged(self):
        with self.assertLogs("employees.views", level="INFO") as captured:
            created = self.client.post(
                "/api/employees/",
                {
                    "full_name": "Тестовый сотрудник",
                    "position": "Специалист",
                    "hired_at": "2026-01-15",
                    "department": None,
                },
                content_type="application/json",
            )
            self.assertEqual(created.status_code, 201)
            url = f"/api/employees/{created.json()['id']}/"
            self.assertEqual(
                self.client.patch(
                    url, '{"position":"Инженер"}', content_type="application/json"
                ).status_code,
                200,
            )
            self.assertEqual(self.client.delete(url).status_code, 204)
        messages = "\n".join(captured.output)

        self.assertIn("Employee created:", messages)
        self.assertIn("(id=", messages)

        self.assertIn("Employee updated: id=", messages)

        self.assertIn("Employee deleted:", messages)

    def test_employee_list_logs_application_event(self):
        with self.assertLogs("employees.views", level="INFO") as captured:
            response = self.client.get("/api/employees/")
        self.assertEqual(response.status_code, 200)
        self.assertIn("Employee list returned successfully", captured.output[0])

    def test_employee_list_loads_departments_in_one_query(self):
        department = Department.objects.create(name="Продажи")
        Employee.objects.bulk_create(
            [
                Employee(
                    full_name=f"Сотрудник {i}",
                    position="Менеджер",
                    hired_at="2026-01-15",
                    department=department,
                )
                for i in range(5)
            ]
        )
        with self.assertNumQueries(1):
            response = self.client.get("/api/employees/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()), 5)
        self.assertEqual(response.json()[0]["department_name"], "Продажи")
