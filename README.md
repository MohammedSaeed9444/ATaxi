# A Taxi: Driver registration

Next.js 16 app where taxi drivers register with a photo, a three-part name (first, father's, grandfather's), a phone number and vehicle details.

Live: https://ataxi-eight.vercel.app (deployed by Vercel on every push to `main`).

Drivers can install it on their phones:
- **Android:** the "تحميل" button downloads the Android app (`/downloads/ataxi.apk`).
- **iPhone:** Share → Add to Home Screen (the "تثبيت" button shows the steps).

## Run locally

```bash
npm install
vercel env pull .env.local   # needs the Vercel CLI and access to the project
npm run dev
```

- `/register`: registration form (also where `/` redirects)
- `/drivers`: list of registered drivers (admin only; sign in at `/admin/login`)

## Where things live

| File | Purpose |
| --- | --- |
| `src/lib/validation.ts` | Field rules (shared by client and server) |
| `src/lib/store.ts` | Storage: Neon Postgres (driver records) + private Vercel Blob (photos) |
| `src/app/register/actions.ts` | Server Action that validates and saves |
| `src/app/register/RegisterForm.tsx` | The form UI |
| `src/app/api/photos/[file]/route.ts` | Serves stored photos |

The `drivers` table is created automatically on first use.

## Admin access

The drivers list and driver photos require the admin password, read from the `ADMIN_PASSWORD`
environment variable (at least 8 characters). Set it on Vercel, then redeploy:

```bash
vercel env add ADMIN_PASSWORD production --sensitive
vercel deploy --prod
```

Changing the password signs out every admin session. For local development, put an
`ADMIN_PASSWORD=...` line in `.env.development.local` (git-ignored).

## Captain accounts and support

- At registration a captain picks a password; they are signed in and land on `/account`
  (their details, review status, and a link to support). They sign in again at `/account/login`
  with their phone number and password.
- `/account/support` is a chat with the admin team. Admins see every conversation at
  `/drivers/messages` (unread counts on the «الرسائل» button) and reply there.
- Captains who registered before passwords existed, or who forgot theirs: on `/drivers`, press
  «رمز دخول جديد» to create an 8-digit code (shown once) and give it to the captain. This also signs
  them out of other devices.
- Captain sessions are signed with a key derived from `ADMIN_PASSWORD`, so changing that password
  signs every captain out too.

## Android app (APK)

`android/` is a [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) Trusted Web Activity
that opens the live site full screen. Site changes reach the app automatically; rebuild the APK
only to change its name, icon, colors or version.

- Package: `com.ataxi.drivers`, config in `android/twa-manifest.json`
- Signing key: `android/ataxi-release.keystore` (alias `ataxi`), password in
  `.env.android-signing.local`. Both are git-ignored. **Back them up**: updates to installed apps
  must be signed with the same key.
- `public/.well-known/assetlinks.json` holds the key's SHA-256 fingerprint. Android uses it to
  confirm the app and site belong together, which hides the browser address bar.

To rebuild (JDK 17 + Android SDK with build-tools 36.1.0), bump `appVersionCode`/`appVersion` in
`twa-manifest.json`, run `bubblewrap update`, then:

```powershell
cd android
.\gradlew.bat assembleRelease
zipalign -p -f 4 app\build\outputs\apk\release\app-release-unsigned.apk aligned.apk
eleasepp-release-unsigned.apk aligned.apk
apksigner sign --ks ataxi-release.keystore --ks-key-alias ataxi --out ataxi.apk aligned.apk
copy ataxi.apk ..\public\downloads\ataxi.apk
```
