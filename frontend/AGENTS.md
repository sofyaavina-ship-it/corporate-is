# Frontend contribution notes

- Use the generated `src/api/schema.d.ts` as the source of truth for API types. Regenerate it with `npm run api:types` while the Django server is running.
- Keep catalogue filters in the URL so links can be shared and browser navigation works.
- Use TanStack Query `queryOptions` factories for remote data.
- Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` before submitting frontend changes.
