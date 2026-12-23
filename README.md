# Corporate IS — Lab 1

Учебный проект по лабораторной работе №1: Git, Docker, Django и PostgreSQL.

## Идея мини-ИС

Учёт сотрудников организации: хранение ФИО, должности и даты приёма на работу.

## Запуск

Для запуска нужен Docker с поддержкой Compose. Команды выполняются в папке проекта.

```powershell
docker compose up -d --build web
docker compose exec web python manage.py migrate
docker compose exec web python manage.py createsuperuser
```

Открыть http://127.0.0.1:8002/admin/ и войти в административную панель.

Для проверки состояния сервисов выполнить `docker compose ps`.

Для остановки выполнить `docker compose down`.
