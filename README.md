# A Taxi: Driver registration

Next.js 16 app where taxi drivers register with a photo, a three-part name (first, father's, grandfather's), a phone number and vehicle details.

Live: https://ataxi-eight.vercel.app (deployed by Vercel on every push to `main`).

Drivers can install it on their phones: an "تثبيت" button on Android, or Share → Add to Home Screen on iPhone.

## Run locally

```bash
npm install
vercel env pull .env.local   # needs the Vercel CLI and access to the project
npm run dev
```

- `/register`: registration form (also where `/` redirects)
- `/drivers`: list of registered drivers

## Where things live

| File | Purpose |
| --- | --- |
| `src/lib/validation.ts` | Field rules (shared by client and server) |
| `src/lib/store.ts` | Storage: Neon Postgres (driver records) + private Vercel Blob (photos) |
| `src/app/register/actions.ts` | Server Action that validates and saves |
| `src/app/register/RegisterForm.tsx` | The form UI |
| `src/app/api/photos/[file]/route.ts` | Serves stored photos |

The `drivers` table is created automatically on first use.
