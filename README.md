# Corporate IS

Учебная CRM для учёта сотрудников и отделов организации.

## Запуск

Для запуска нужен Docker с поддержкой Compose. В папке проекта выполнить

```powershell
docker compose up -d --build
docker compose exec web python manage.py migrate
docker compose exec web python manage.py createsuperuser
```

Административная панель доступна по адресу http://127.0.0.1:8000/admin/ .
Если администратор уже создан, повторно создавать его не нужно.

## REST API

Списки и создание объектов

- http://127.0.0.1:8000/api/departments/
- http://127.0.0.1:8000/api/employees/

Для просмотра, изменения и удаления одного объекта добавить его ID к адресу, например `/api/employees/1/`.

Пример создания отдела в PowerShell

```powershell
$body = @{name="Продажи"; description="Отдел продаж"} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/departments/ -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes($body))
```

В ответе будет ID отдела. Его можно передать в поле `department` при создании сотрудника. Для частичного изменения используйте PATCH, для удаления — DELETE.

Пример вывода проверки API находится в [docs/api-check.txt](docs/api-check.txt). Его можно получить повторно командой `python scripts/check_api.py` после установки зависимостей из `requirements/dev.txt`. Проверка использует временную базу SQLite в памяти и не меняет данные PostgreSQL.

## Идея мини-ИС

Учёт сотрудников и отделов организации. У сотрудника может быть один отдел. При удалении отдела запись сотрудника сохраняется.


## Число запросов к отделам

Для списка сотрудников добавлено поле `department_name`. Без предварительной загрузки отдела сериализатор обращается к базе для каждого сотрудника. В выборке списка используется `select_related("department")`.

При проверке на 10 сотрудниках из 10 отделов получено 11 SQL-запросов без `select_related` и 1 запрос с ним. Измерение выполнено на временной SQLite. Повторить его можно командой `python scripts/measure_employee_queries.py` после установки зависимостей из `requirements/dev.txt`. Скрипт также считает точные повторы и повторяющиеся шаблоны после замены чисел на `?`. Это отдельное измерение, его подсчёт может отличаться от показателей Debug Toolbar.

Фактический вывод проверки сохранён в [docs/sql-query-check.txt](docs/sql-query-check.txt).

## Прикладное логирование

При успешной выдаче списка сотрудников приложение записывает событие уровня INFO в консоль. При работе в Docker сообщения доступны через `docker compose logs web`. Тест `test_employee_list_logs_application_event` проверяет появление события.

При создании, изменении и удалении сотрудника в журнал записываются тип действия и ID записи. Имя сотрудника в журнал не попадает. Уровень сообщений приложения задаётся переменной `LOG_LEVEL`, по умолчанию используется `INFO`. Проверка этих событий находится в `test_employee_changes_are_logged`.


## Лабораторная №5: каталог интернет-магазина

Каталог добавлен в существующий проект рядом с CRM. Он использует PostgreSQL, общую модель `accounts.User`, дерево категорий, карточки товаров со скидками, отзывы и REST API.

### Запуск и демонстрационные данные

```powershell
docker compose up -d --build
docker compose exec web python manage.py migrate
docker compose exec web python manage.py seed_catalog --images
```

Повторный запуск команды обновляет те же записи и не добавляет дубликаты. Загруженные изображения и собранные статические файлы остаются локальными и не попадают в Git.

### Возможности

- витрина `/` с категориями, пагинацией, диапазоном цен, наличием, скидкой и сортировкой;
- поиск PostgreSQL `websearch_to_tsquery` с русским словарём, `GeneratedField` типа `tsvector` и GIN-индексом;
- подсказки при опечатках через `pg_trgm` и `TrigramWordSimilarity`;
- регистрация покупателя по `/accounts/signup/`, вход и выход через POST;
- отзывы с ограничением «один отзыв на товар от одного пользователя» и рейтингом только по опубликованным отзывам;
- API категорий `/api/catalog/categories/`, списка товаров `/api/catalog/products/` и отзывов `/api/catalog/products/<slug>/reviews/`.

Примеры поиска: `/?q=ноутбуки` находит товары «Ноутбук», а `/?q=наушнеки` показывает подсказки для четырёх моделей наушников. API каталога использует тот же `ProductFilter`, что и HTML-витрина.

### Проверки ЛР5

```powershell
docker compose exec web python manage.py check
docker compose exec web python manage.py makemigrations --check --dry-run
docker compose exec web python manage.py test catalog --verbosity 1
docker compose exec web python manage.py test --verbosity 1
```

На PostgreSQL выполнены 12 тестов каталога и 17 тестов всего проекта. В тесте витрины проверяется постоянное число из четырёх SQL-запросов, включая фильтр категории и наличия. Структура таблицы и индексы сохранены в [docs/lab5-schema.txt](docs/lab5-schema.txt).

Pull Request ЛР5: [#10 — feature/catalog](https://github.com/sofyaavina-ship-it/corporate-is/pull/10). Он открыт поверх ветки ЛР4 `feature/docker-dev`, чтобы содержать только изменения каталога; после слияния PR #9 его можно retarget в `develop`.

## Прод-подобный стенд (лабораторная №7)

Dev-образ и production-образ собираются из одного многоэтапного `Dockerfile`. Для стенда подготовьте отдельные секреты и сертификат:

```powershell
Copy-Item .env.prod.example .env.prod
New-Item -ItemType Directory -Force nginx\certs
& 'C:\Program Files\Git\usr\bin\openssl.exe' req -x509 -nodes -newkey rsa:2048 -days 365 -keyout nginx\certs\localhost.key -out nginx\certs\localhost.crt -subj '/CN=localhost' -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1'
```

Замените `SECRET_KEY` и `POSTGRES_PASSWORD` уникальными значениями для стенда. Создайте `nginx/certs/localhost.crt` и `localhost.key` для `localhost`, затем запустите:

```powershell
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

Сервисы запускаются в порядке `db` → `migrate` → `web` → `nginx`; Mailpit стенда доступен на порту 8026. Стенд открывается по `https://localhost`, а HTTP перенаправляется на HTTPS. Браузер покажет предупреждение для самоподписанного локального сертификата. Проверка приложения и базы: `https://localhost/healthz/`.

Не добавляйте `.env.prod`, `nginx/certs/` и `backups/` в Git. Версия стенда задаётся через `APP_VERSION` в `.env.prod` и записывается в ответ `/healthz/`.

## React SPA: вход, корзина и заказы (лабораторная №9)

Frontend запускается в dev через Vite на `http://localhost:5173`, API остаётся в Django. Схема OpenAPI доступна по `/api/schema/`, интерактивная документация — `/api/docs/`.

- регистрация и JWT вход: `/api/auth/register/`, `/api/auth/token/`; профиль и роль: `/api/auth/me/`;
- гостевая корзина хранится в localStorage с версией формата и переносится в серверную при входе;
- личный кабинет `/orders` показывает заказы постранично, `/orders/<id>` — состав и историю;
- менеджерский раздел `/manager/orders` показывает только разрешённые сервером переходы статусов; отмена требует комментарий;
- на странице товара вошедший пользователь может поставить оценку и оставить один отзыв.

Проверки ЛР9:

```powershell
docker compose exec web python manage.py check
docker compose exec web python manage.py test --settings=config.settings.test
docker compose exec web python manage.py spectacular --validate --fail-on-warn
docker compose exec frontend npm run typecheck
docker compose exec frontend npm run lint
docker compose exec frontend npm test
docker compose exec frontend npm run test:e2e
docker compose exec frontend npm run build
```

Playwright e2e использует Chromium и проверяет перенос корзины, оформление заказа, действие менеджера и отказ покупателю в доступе к менеджерскому разделу.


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

## Почему потребовалось пересоздать базу данных

Кастомную модель пользователя `accounts.User` необходимо подключать
до выполнения первых миграций проекта. В нашей базе миграции Django
уже были применены со стандартной моделью `auth.User`, поэтому
таблицы и зависимости встроенных приложений, в частности `admin`,
были связаны со старой моделью пользователя.

После изменения `AUTH_USER_MODEL` Django обнаружил несовместимую
историю миграций: миграция административной панели уже была применена,
хотя теперь она зависит от миграции новой модели пользователя.
Возникла ошибка `InconsistentMigrationHistory`.

В учебном проекте мы сохранили данные сотрудников в fixture,
пересоздали базу и применили миграции заново уже с `accounts.User`.
В реальном проекте так поступать с рабочей базой нельзя:
переход требует отдельного плана миграции данных и связей.

## Оптимизация запросов (N+1)

В `EmployeeSerializer` добавлено поле `department_name`, которое
получает название связанного отдела.

Без `select_related("department")` Django выполнял отдельные запросы
для получения отделов сотрудников, что приводило к проблеме N+1.

Для оптимизации использован `select_related("department")`.
Он выполняет SQL JOIN и позволяет получить сотрудников вместе
с данными связанных отделов одним запросом.

Результаты измерений в Django Debug Toolbar:

| Показатель | До оптимизации | После оптимизации |
|---|---:|---:|
| SQL-запросы на странице | 16 | 4 |
| Время выполнения | 14,89 мс | 4,28 мс |
| Похожие запросы | 12 | — |
| Дубликаты | 12 | — |

Количество запросов на странице сократилось на 75%, время выполнения —
примерно на 71,3%. Указано общее число SQL-запросов страницы,
а не только запросов к таблице сотрудников.

## Разработка в Docker

Скопируйте `.env.example` в `.env`, задайте уникальные `SECRET_KEY` и `POSTGRES_PASSWORD`, затем выполните:

```powershell
Copy-Item .env.example .env
docker compose up -d --build
docker compose ps
docker compose exec web python manage.py migrate
docker compose exec web python manage.py test
```

Внутри Compose Django подключается к PostgreSQL по имени сервиса `db:5432`. `localhost` внутри контейнера `web` означает сам контейнер `web`, а не контейнер базы. Для локального подключения с компьютера используется опубликованный порт `POSTGRES_HOST_PORT`.

Исходный код подключён через bind mount `.:/app`, а данные PostgreSQL хранятся в именованном томе `pgdata`. Команда `docker compose down` удаляет контейнеры и сеть, сохраняя базу; `docker compose down -v` также удаляет том и данные.

## Корзина, заказы и тесты

Корзина хранится в PostgreSQL. У гостя в сессии хранится только id корзины; при входе товары объединяются с корзиной пользователя. Заказ оформляется транзакционно: цены сохраняются в позициях заказа, остатки списываются через `F()`, переходы статусов записываются в журнал. Письма отправляются после commit и доступны в Mailpit по адресу `http://localhost:8025`.

Создать группу менеджеров после миграций можно повторно запускаемой командой:

```powershell
docker compose exec web python manage.py setup_groups
```

Проверки выполняются с быстрым тестовым хешером паролей:

```powershell
docker compose exec web python manage.py check
docker compose exec web python manage.py test --settings=config.settings.test
docker compose exec web coverage run manage.py test --settings=config.settings.test
docker compose exec web coverage report
```

Счётчик `PromoCode.used_count` увеличивается в транзакции оформления только после проверки действующего промокода и блокировки его строки. Поэтому неуспешная попытка заказа не расходует использование, а конкурентные заказы не превышают `max_uses`.

API требует аутентификацию JWT или сессию. Каталог остаётся открытым, а API сотрудников требует Django-разрешения для соответствующей модели. Тесты ЛР6 проверяют изменение ответа анонимному пользователю с 403 на 401. Последний полный запуск: 38 тестов, OK; покрытие — 89%.

Получить JWT-пару можно через `POST /api/auth/token/`; далее доступны `GET /api/cart/`, `POST /api/cart/items/`, `PATCH` и `DELETE /api/cart/items/<product_id>/`, `GET` и `POST /api/orders/`, а также `POST /api/orders/<id>/status/` для менеджера.

## Адресная книга

Авторизованный покупатель управляет сохранёнными адресами по адресу `/orders/addresses/`. Первый адрес автоматически становится основным; переключение основного защищено условным уникальным ограничением в PostgreSQL. При оформлении заказа форма предлагает основной адрес или другой адрес владельца. Заказ хранит текстовый снимок адреса, поэтому дальнейшее редактирование адресной книги не меняет историю заказа.

## Лабораторная №10: production SPA и nginx

Production Compose собирает фронтенд в `node:24-slim`, а затем копирует только собранный `dist` в `nginx:1.29-alpine`. Версия передаётся при сборке через `APP_VERSION`. В nginx настроены SPA fallback, прокси для `/api/`, `/admin/`, `/healthz/`, `/static/` и `/media/`, долгий кеш для хешированных `/assets/` и `no-cache` для `index.html`. Ответы SPA содержат CSP и защитные HTTP-заголовки.

Страницы входа, регистрации, корзины, заказов и менеджера загружаются по требованию. Формы и Zod находятся в отдельных chunks; review form также загружается лениво. Для анализа размера сборки выполните `ANALYZE=1 npm run build` из `frontend/`; отчёт создаётся в `frontend/bundle-analysis.html` и не попадает в Git. Наведение на ссылки входа и оформления заказа предварительно загружает соответствующий chunk.

Проверки фронтенда и HTTPS E2E запускаются из Node 24 контейнера. Production HTTPS доступен по адресу `https://localhost`.

```powershell
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build --wait
docker compose -f docker-compose.prod.yml --env-file .env.prod ps
docker compose -f docker-compose.prod.yml --env-file .env.prod exec web python manage.py check
```

Для локального прогона фронтенд проверок в Node контейнере используйте `npm run typecheck`, `npm run lint`, `npm test` и `npm run build`; E2E команда — `npm run e2e`. Реальные снимки трёх HTTPS E2E сценариев сохранены в `outputs/lab10/`.

## Сравнение товаров

В каталоге или карточке товара можно добавить его к сравнению. Список хранится в сессии и доступен гостям; сравниваются не более четырёх активных товаров из одной категории верхнего уровня. На странице `/compare/` показаны цена, скидка, рейтинг, наличие и характеристики из JSON-поля `specifications`. Значения, которые отличаются, подсвечиваются. Характеристики редактируются в карточке товара в Django Admin.

### Git-flow

- `main` хранит релизы.
- `develop` — основная ветка разработки.
- каждую задачу делайте в `feature/*`, созданной от `develop`, затем отправляйте Pull Request обратно в `develop`.
- для `main` и `develop` включите защиту: изменения только через PR, без force-push. Для этой модели истории оставьте merge commits и отключите squash/rebase.

### Проверки кода

В PowerShell на хосте установите инструменты для разработки:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements/dev.txt
pre-commit install
```

Затем выполните `ruff check .`, `pre-commit run --all-files` и проверьте `git diff`. Хуки форматируют код и проверяют YAML, большие файлы, приватные ключи и правила Ruff.

## Лабораторная №8: React-каталог

Фронтенд каталога находится в `frontend/` и запускается вместе с Django через `docker compose up -d --build`. Страница доступна на http://localhost:5173, OpenAPI-схема — на http://localhost:8000/api/schema/, Swagger UI — на http://localhost:8000/api/docs/. Vite проксирует запросы `/api` и `/media` к Django.

Типы API обновляются командой `npm run api:types` из `frontend/`, когда Django доступен на порту 8000. Проверки фронтенда: `npm run typecheck`, `npm run lint`, `npm test` и `npm run build` из `frontend/`. Тесты каталога используют Vitest, Testing Library и MSW.
