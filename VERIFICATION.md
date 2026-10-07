# Verification record

Implementation date: 6 October 2026.

Final continuation check: 7 October 2026. The production build passed again after the mobile-footer fix. At 390 × 844 px, the form footer now remains within the viewport; the targeted browser assertion passed.

## Completed locally

- Next.js production build: passed, including TypeScript compilation and route generation.
- ESLint: passed with no errors or warnings.
- Domain tests: 5 passed (separate currency totals, overdue/paid handling, archive/completion logic, CSV escaping/formula protection, local calendar dates).
- PostgreSQL migration and security tests: passed using PGlite running real PostgreSQL semantics with minimal Supabase host-schema fixtures.
- The database tests create two distinct users and exercise signup-trigger profiles/settings, username uniqueness, clients/projects, three numbered versions, revisions, payment recording, paid dates, and project completion.
- Verified row ownership policies, rejected ownership spoofing, blocked cross-user foreign keys, restricted email lookup, private image access rules, protected referenced images, single-final-version selection, and archive/history retention.
- Application launched using the production server. A separate, explicitly labeled `/preview` provides sample records without requiring external credentials.

## Browser verification

The local browser harness passed 44 route/viewport checks: 11 routes at each requested viewport width, **1440, 1024, 768, and 390 px**. No horizontal overflow or browser page errors were found. Desktop, mobile, form, and dark screenshots were inspected. The sample workflow passed:

- Creating a client and project.
- Global search and navigation to the new project.
- Uploading three sample images.
- Selecting a final version, then switching to another while keeping exactly one final.
- Creating a revision related to a version.
- Adding a payment and marking it paid.
- Completing and archiving a project.
- Light, dark, and system theme controls.
- CSV download and modal keyboard focus containment.
- Rendering with a different browser timezone.

Browser workflow checks use the isolated **in-memory preview**, not a live Supabase connection. This distinction is intentional and must not be interpreted as hosted authentication, storage, or persistence verification.

## Awaiting your Supabase setup

You requested setup instructions instead of connecting a live project. The following are implemented but **not verified against a hosted Supabase project**:

- Email/password signup and confirmation-email delivery.
- Username/email password login and persistent cookie sessions.
- Forgot-password email delivery, PKCE callback, and reset-password flow.
- Actual Storage API upload and signed-preview delivery.
- Data survival after restarting the application against your production database.
- Two-user isolation against hosted Supabase Auth/PostgREST/Storage services.
- Vercel deployment and its environment/redirect configuration.

Use `tests/supabase.mjs` on a disposable staging project and the manual checklist in `README.md` to complete these checks. The app includes no database resets, automatic destructive migrations, or business-data browser-storage fallback.
