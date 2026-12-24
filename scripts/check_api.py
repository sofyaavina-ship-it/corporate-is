"""Exercise the API over HTTP using an isolated in-memory database."""

import json
import sys
import threading
from importlib import import_module
from pathlib import Path
from urllib.request import Request, urlopen
from wsgiref.simple_server import WSGIRequestHandler, make_server

import django
from django.conf import settings
from django.core.management import call_command
from django.core.wsgi import get_wsgi_application

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

project_settings = import_module("config.settings.dev")

values = {k: v for k, v in vars(project_settings).items() if k.isupper()}
values["DATABASES"] = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}}
settings.configure(**values)
django.setup()

call_command("migrate", verbosity=0)


class QuietHandler(WSGIRequestHandler):
    def log_message(self, format, *args):
        pass


server = make_server("127.0.0.1", 0, get_wsgi_application(), handler_class=QuietHandler)
base = f"http://127.0.0.1:{server.server_port}"
errors = []


def request(method, path, expected, data=None):
    body = json.dumps(data, ensure_ascii=False).encode("utf-8") if data is not None else None
    req = Request(
        base + path, data=body, method=method, headers={"Content-Type": "application/json"}
    )
    with urlopen(req, timeout=15) as response:
        status = response.status
        content = response.read().decode("utf-8")
    print(f"{method} {path} -> {status}")
    if content:
        print(content)
    if status != expected:
        raise RuntimeError(f"Expected {expected}, got {status}")
    return json.loads(content) if content else None


def exercise():
    try:
        print("HTTP API verification. Database: isolated SQLite in memory.")
        department = request(
            "POST", "/api/departments/", 201, {"name": "Продажи", "description": "Отдел продаж"}
        )
        department_url = f"/api/departments/{department['id']}/"
        request("GET", "/api/departments/", 200)
        request("GET", department_url, 200)
        request("PATCH", department_url, 200, {"description": "Отдел CRM"})
        employee = request(
            "POST",
            "/api/employees/",
            201,
            {
                "full_name": "Анна Иванова",
                "position": "Менеджер",
                "hired_at": "2026-09-15",
                "department": department["id"],
            },
        )
        employee_url = f"/api/employees/{employee['id']}/"
        request("GET", "/api/employees/", 200)
        request("GET", employee_url, 200)
        request("PATCH", employee_url, 200, {"position": "Ведущий менеджер"})
        request("DELETE", employee_url, 204)
        request("DELETE", department_url, 204)
    except Exception as exc:
        errors.append(exc)
    finally:
        server.shutdown()


thread = threading.Thread(target=exercise)
thread.start()
server.serve_forever()
thread.join()
server.server_close()
if errors:
    raise errors[0]
