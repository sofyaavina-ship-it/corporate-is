# Corporate IS

Учебная CRM для учёта сотрудников и отделов организации.

## Запуск

Для запуска нужен Docker с поддержкой Compose. В папке проекта выполнить

```powershell
docker compose up -d --build web
docker compose exec web python manage.py migrate
docker compose exec web python manage.py createsuperuser
```

Административная панель доступна по адресу http://127.0.0.1:8002/admin/ .
Если администратор уже создан, повторно создавать его не нужно.

## REST API

Списки и создание объектов

- http://127.0.0.1:8002/api/departments/
- http://127.0.0.1:8002/api/employees/

Для просмотра, изменения и удаления одного объекта добавить его ID к адресу, например `/api/employees/1/`.

Пример создания отдела в PowerShell

```powershell
$body = @{name="Продажи"; description="Отдел продаж"} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8002/api/departments/ -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes($body))
```

В ответе будет ID отдела. Его можно передать в поле `department` при создании сотрудника. Для частичного изменения используйте PATCH, для удаления — DELETE.

Пример вывода проверки API находится в [docs/api-check.txt](docs/api-check.txt). Его можно получить повторно командой `python scripts/check_api.py` после установки зависимостей из `requirements.txt`. Проверка использует временную базу SQLite в памяти и не меняет данные PostgreSQL.

## Идея мини-ИС

Учёт сотрудников и отделов организации. У сотрудника может быть один отдел. При удалении отдела запись сотрудника сохраняется.
