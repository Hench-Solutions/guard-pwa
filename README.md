# Vimpact Gate

The phone app for Vimpact Care gate guards. It installs from the browser (PWA).

## What it does

- Sign in with a mobile number and PIN
- Create a gate pass with photos
- Keep working without a network and send saved passes when it is back
- See earlier gate passes

Built with React and Vite. It talks to `vimpact-api`; the office app is `vimpactapp`.

## Run locally

Needs Node.js 22.22.1+, Bun and a running `vimpact-api`.

```bash
bun install
cp .env.example .env.development
bun run dev
```

## Scripts

| Command             | Description                  |
| ------------------- | ---------------------------- |
| `bun run dev`       | Local dev server             |
| `bun run build`     | Production build             |
| `bun run lint`      | ESLint                       |
| `bun run lint:fix`  | ESLint with autofix          |
| `bun run fmt`       | Format with Prettier         |
| `bun run fmt:check` | Check formatting             |
| `bun run validate`  | Lint, format check and build |

A Husky pre-commit hook runs lint-staged, then the ggshield secret scan if ggshield is installed.
