# A Taxi: Driver registration

Next.js 16 app where taxi drivers register with a photo, a three-part name (first, father's, grandfather's), a phone number and vehicle details.

## Run

```bash
npm install
npm run dev
```

- `/register`: registration form (also where `/` redirects)
- `/drivers`: list of registered drivers

## Where things live

| File | Purpose |
| --- | --- |
| `src/lib/validation.ts` | Field rules (shared by client and server) |
| `src/lib/store.ts` | File-based storage: `data/drivers.json` + `data/photos/` |
| `src/app/register/actions.ts` | Server Action that validates and saves |
| `src/app/register/RegisterForm.tsx` | The form UI |
| `src/app/api/photos/[file]/route.ts` | Serves stored photos |

`store.ts` is a local-development stand-in. Replace it with a real database and object storage before production.
