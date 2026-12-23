import logging

from rest_framework import viewsets

from .models import Department, Employee
from .serializers import DepartmentSerializer, EmployeeSerializer

logger = logging.getLogger(__name__)


class EmployeeViewSet(viewsets.ModelViewSet):
    queryset = Employee.objects.select_related("department")
    serializer_class = EmployeeSerializer

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        logger.info("Employee list returned successfully")
        return response

    def perform_create(self, serializer):
        employee = serializer.save()
        logger.info("Employee created: id=%s", employee.pk)

    def perform_update(self, serializer):
        employee = serializer.save()
        logger.info("Employee updated: id=%s", employee.pk)

    def perform_destroy(self, instance):
        employee_id = instance.pk
        instance.delete()
        logger.info("Employee deleted: id=%s", employee_id)


class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
