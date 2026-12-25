# Правила проекта

Магазин использует Django REST Framework и PostgreSQL. Фронтенд находится в `frontend/` и использует React 19, TypeScript, Vite, React Router 8 и TanStack Query 5.

## Backend
- Изменения API сопровождай проверкой `docker compose exec web python manage.py check` и Django-тестами.
- Поддерживай OpenAPI-контракт: типы фронтенда генерируются из `/api/schema/`.

## Frontend
- Маршрутизация — `react-router` в data mode; не используй `react-router-dom`.
- Серверные данные загружай через TanStack Query и queryOptions, без fetch в эффектах.
- Используй типы из `frontend/src/api/schema.d.ts`; не добавляй `any`.
- Фильтры каталога хранятся в URL, API-запросы идут через типизированный клиент.
- Проверка: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` из `frontend/`.
