from django.test import TestCase
from rest_framework.test import APIClient

from .models import Department, Employee


class DepartmentRelationTests(TestCase):
    def test_deleting_department_preserves_employee(self):
        department = Department.objects.create(name="Продажи")
        employee = Employee.objects.create(
            full_name="Анна Иванова", position="Менеджер",
            hired_at="2026-09-15", department=department,
        )
        self.assertEqual(list(department.employees.all()), [employee])
        department.delete()
        employee.refresh_from_db()
        self.assertIsNone(employee.department)


class ApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_department_and_employee_crud(self):
        department = self.client.post(
            "/api/departments/", {"name": "Продажи", "description": "Отдел продаж"}, format="json"
        )
        self.assertEqual(department.status_code, 201)
        department_url = f"/api/departments/{department.data['id']}/"
        self.assertEqual(self.client.get("/api/departments/").status_code, 200)
        self.assertEqual(self.client.get(department_url).status_code, 200)
        self.assertEqual(self.client.patch(department_url, {"description": "Отдел CRM"}, format="json").status_code, 200)
        employee = self.client.post("/api/employees/", {
            "full_name": "Анна Иванова", "position": "Менеджер",
            "hired_at": "2026-09-15", "department": department.data["id"],
        }, format="json")
        self.assertEqual(employee.status_code, 201)
        employee_url = f"/api/employees/{employee.data['id']}/"
        self.assertEqual(self.client.get("/api/employees/").status_code, 200)
        self.assertEqual(self.client.get(employee_url).status_code, 200)
        self.assertEqual(self.client.patch(employee_url, {"position": "Ведущий менеджер"}, format="json").status_code, 200)
        self.assertEqual(self.client.delete(employee_url).status_code, 204)
        self.assertEqual(self.client.delete(department_url).status_code, 204)
