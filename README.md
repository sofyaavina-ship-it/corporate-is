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


## Число запросов к отделам

Для списка сотрудников добавлено поле `department_name`. Без предварительной загрузки отдела сериализатор обращается к базе для каждого сотрудника. В выборке списка используется `select_related("department")`.

При проверке на 10 сотрудниках из 10 отделов получено 11 SQL-запросов без `select_related` и 1 запрос с ним. Измерение выполнено на временной SQLite. Повторить его можно командой `python scripts/measure_employee_queries.py` после установки зависимостей. Скрипт также считает точные повторы и повторяющиеся шаблоны после замены чисел на `?`. Это отдельное измерение, его подсчёт может отличаться от показателей Debug Toolbar.

Фактический вывод проверки сохранён в [docs/sql-query-check.txt](docs/sql-query-check.txt).

## Прикладное логирование

При успешной выдаче списка сотрудников приложение записывает событие уровня INFO в консоль. При работе в Docker сообщения доступны через `docker compose logs web`. Тест `test_employee_list_logs_application_event` проверяет появление события.

При создании, изменении и удалении сотрудника в журнал записываются тип действия и ID записи. Имя сотрудника в журнал не попадает. Уровень сообщений приложения задаётся переменной `LOG_LEVEL`, по умолчанию используется `INFO`. Проверка этих событий находится в `test_employee_changes_are_logged`.


## Настройки Django (лабораторная №3, часть 1)

Настройки разделены на `config/settings/base.py`, `dev.py` и `prod.py`. Команды через `manage.py` по умолчанию используют dev, WSGI/ASGI — prod. Для явного выбора окружения используйте `--settings=config.settings.prod`.

Перед запуском скопируйте `.env.example` в `.env`, задайте уникальный секретный ключ и пароль PostgreSQL. Сгенерировать ключ можно командой:

```powershell
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

В `.env` задаются `SECRET_KEY`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `DB_CONN_MAX_AGE` и `LOG_LEVEL`. Файл `.env` не коммитится. Для Docker Compose база доступна приложению по имени хоста `db`; локально используйте `localhost` в `DATABASE_URL`.

Проверки после настройки локального окружения:

```powershell
python manage.py check
python manage.py check --deploy --settings=config.settings.prod
python manage.py diffsettings
```

Продакшен-настройки включают HTTPS redirect, secure cookies и HSTS. Перед реальным развёртыванием домены в `ALLOWED_HOSTS` и `CSRF_TRUSTED_ORIGINS` должны соответствовать инфраструктуре с HTTPS-прокси. В учебной конфигурации для HSTS preload задан годовой срок; не включайте preload на домене, пока не убедитесь, что все поддомены постоянно обслуживаются по HTTPS.


## Почему потребовалось пересоздать базу при добавлении кастомного пользователя

Изначально проект использовал стандартную модель пользователя Django (`auth.User`).
При первых миграциях Django создал таблицы авторизации и административной панели,
которые ссылались на стандартную модель пользователя.

Позже мы добавили собственную модель `accounts.User` на основе `AbstractUser`
и указали её в настройке `AUTH_USER_MODEL`.

После этого Django обнаружил несогласованность истории миграций:
миграция `admin.0001_initial` уже была применена, хотя теперь она зависит
от миграции `accounts.0001_initial`.

Безопасно переключить модель пользователя в уже мигрированной базе непросто,
поскольку на неё завязаны встроенные приложения Django и существующие данные.
Поэтому в рамках учебного проекта мы пересоздали базу данных и применили
все миграции заново с самого начала.

Вывод: кастомную модель пользователя рекомендуется создавать в самом начале
нового Django-проекта, до выполнения первых миграций.