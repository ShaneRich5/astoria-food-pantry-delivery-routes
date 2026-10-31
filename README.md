This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Development

| Command                               | What it does                                              |
| ------------------------------------- | --------------------------------------------------------- |
| `npm run dev`                         | Start the dev server                                      |
| `npm run check`                       | ESLint, Prettier check and type-check. Run before pushing |
| `npm run lint:fix` / `npm run format` | Auto-fix lint issues / format every file                  |
| `npm run build`                       | Production build (CI runs this too)                       |

`npm install` sets up two git hooks via husky:

- **pre-commit**: lint-staged runs ESLint and Prettier on staged files, then type-checks if any TypeScript changed.
- **commit-msg**: commitlint enforces [Conventional Commits](https://www.conventionalcommits.org/) (`feat: …`, `fix: …`, `chore: …`).

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs lint, format check, type-check and build on every pull request and every push to `main`.

Component files under `components/` are kebab-case (`route-card.tsx`). See [AGENTS.md](AGENTS.md) for project conventions.

## Delivery data

Deliveries come from a CSV file: **Import deliveries › Download template** gives
a CSV with every column the importer reads and one example row, which can be
filled in and imported back with **Add from CSV** or **Replace with CSV**.
Name, Address, Latitude and Longitude are required; invalid rows are skipped and
reported. Until something is imported, the app shows sample deliveries.

Loading from and saving to a Google Sheet is built but hidden while the pantry
decides how delivery data is managed. Set `NEXT_PUBLIC_ENABLE_GOOGLE_SHEETS=true`
to show it again; see [docs/google-sheets.md](docs/google-sheets.md) for the
sheet format and the one-time Google Cloud setup.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
