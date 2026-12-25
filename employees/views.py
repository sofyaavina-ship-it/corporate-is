import logging

from rest_framework import viewsets

from .models import Department, Employee
from .permissions import StrictDjangoModelPermissions
from .serializers import DepartmentSerializer, EmployeeSerializer

logger = logging.getLogger(__name__)


class EmployeeViewSet(viewsets.ModelViewSet):
    queryset = Employee.objects.select_related("department")
    serializer_class = EmployeeSerializer
    permission_classes = [StrictDjangoModelPermissions]
    pagination_class = None

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        logger.info("Employee list returned successfully")
        return response

    def perform_create(self, serializer):
        employee = serializer.save()
        logger.info(
            "Employee created: %s (id=%s), user=%s",
            employee.full_name,
            employee.pk,
            self.request.user,
        )

    def perform_update(self, serializer):
        employee = serializer.save()
        logger.info("Employee updated: id=%s", employee.pk)

    def perform_destroy(self, instance):
        logger.warning(
            "Employee deleted: %s (id=%s), user=%s",
            instance.full_name,
            instance.pk,
            self.request.user,
        )
        instance.delete()


class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.order_by("pk")
    serializer_class = DepartmentSerializer
    permission_classes = [StrictDjangoModelPermissions]
