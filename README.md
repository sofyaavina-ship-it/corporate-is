# Corporate IS — Lab 1

Учебный проект по лабораторной работе №1: Git, Docker, Django и PostgreSQL.

## Идея мини-ИС

Учёт сотрудников организации: хранение ФИО, должности и даты приёма на работу.

## Запуск (после установки зависимостей и Docker)

1. Создать виртуальное окружение и установить зависимости:
   `python -m venv venv`
   `pip install -r requirements.txt`
2. Создать локальный `.env` по образцу `.env.example`.
3. Запустить PostgreSQL: `docker compose up -d`.
4. Выполнить миграции: `python manage.py migrate`.
5. Создать администратора: `python manage.py createsuperuser`.
6. Запустить Django: `python manage.py runserver`.
7. Открыть `http://127.0.0.1:8000/admin/`.

## Примечание

На текущем этапе проект подготовлен по методичке. Для фактического запуска нужны установленный Docker Engine и зависимости Python из `requirements.txt`.
