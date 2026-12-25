# Frame

A focused Next.js + TypeScript workspace for independent YouTube thumbnail designers. Includes clients, projects, private thumbnail versions, revision timelines, payment tracking, account settings, CSV exports, and responsive light/dark/system themes.

## About Frame

Frame is a focused workspace designed to help independent YouTube thumbnail designers manage their creative business without relying on multiple disconnected tools.

The project aims to simplify client management, thumbnail workflows, revisions, and payment tracking in one place.

## Key Features

- Client and project management
- Private thumbnail uploads and version tracking
- Revision timelines and final thumbnail selection
- Payment tracking and CSV exports
- Secure authentication and account management
- Responsive desktop and mobile layouts
- Light, dark, and system themes
- Interactive preview with disposable sample data

## Technology Stack

- Next.js
- TypeScript
- React
- Supabase
- PostgreSQL
- Vercel

## Run locally

Use Node.js 22.13+ or Node.js 24 and pnpm (or npm).

```sh
pnpm install
cp .env.example .env.local
pnpm dev
```

On Windows PowerShell, replace the copy command with `Copy-Item .env.example .env.local`.

Open http://localhost:3000. Before Supabase is configured, the sign-in screen explains setup and links to `/preview`. The preview uses clearly labeled, disposable sample data held only in React memory. It never writes to your database and is not an account or a persistence fallback.

## Required Supabase setup

1. Create a Supabase project. Keep its database password securely in your password manager.
2. Open SQL Editor and run `supabase/migrations/001_initial.sql` **once on a new project**. It creates the seven MVP tables, ownership policies, signup trigger, sequence/final-selection functions, and a private `thumbnails` bucket. It does not reset or delete data. For subsequent schema changes, add a new migration; do not rerun the initial migration.
3. In Authentication, enable email/password signup. Keep email confirmation enabled. Set the minimum password length to 10. No social, OTP, or phone login is used by the app.
4. Set Site URL to `http://localhost:3000` for development. Add these redirect URLs:
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/auth/callback?next=/reset-password`
5. Use the standard Supabase confirmation and reset email templates containing `{{ .ConfirmationURL }}`. This app uses PKCE; open the email link in the same browser/device that requested it. Configure custom SMTP for production delivery and review Supabase Auth rate limits before public launch.
6. Copy the project URL, publishable key, and server-only service-role key into `.env.local`. Do not commit it. Restart Next.js after changing environment variables.
7. Create your account through `/signup`. Confirm the email, then sign in with your email **or** username.

The public key is intentionally public. The service-role key is used **only in a server action** to resolve a username to an email immediately before a password login. No email lookup endpoint or public RPC is exposed; authenticated users cannot call the lookup function. Business queries and storage use the signed-in user's token and RLS, never the service role. Without the service-role key, email login still works; username login asks for email instead.

## Environment variables

| Variable                               | Purpose                                                               |
| -------------------------------------- | --------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase project URL                                                  |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public project API key                                                |
| `SUPABASE_SERVICE_ROLE_KEY`            | Server-only username resolution; never prefix with `NEXT_PUBLIC_`     |
| `NEXT_PUBLIC_SITE_URL`                 | Exact app origin, e.g. `https://frame.example.com`; no trailing slash |

## Deploy to Vercel

1. Push this `frame` directory as a Git repository, excluding `.env.local`, `node_modules`, and `.next`.
2. Import it in Vercel. Select the Next.js preset and Node.js 22 or 24. If this folder sits inside another repository, set the Root Directory to its path.
3. Add all four environment variables in Vercel. Set `NEXT_PUBLIC_SITE_URL` to your production HTTPS origin. Set the correct values separately for preview deployments; use a separate Supabase project for staging.
4. Run the migration in the intended Supabase project before first use. Deploy with `pnpm build`; Vercel manages the start command.
5. In Supabase Auth, set the production Site URL and add the two production `/auth/callback` redirect URLs shown above, including the reset-password query variant.
6. Run the live verification checklist below before inviting real users.

Redeploys replace app code only. There is no reset-on-start, seed-on-start, automatic schema reset, or production deletion routine.

## Where data lives

- **Supabase PostgreSQL:** profiles, clients, projects, thumbnail metadata, revisions, payments, and business/theme settings.
- **Supabase Auth:** account identity, password hashes, sessions, and email recovery.
- **Private Supabase Storage bucket `thumbnails`:** JPG, PNG, and WebP thumbnail images, up to 5 MB each. Browser previews use temporary signed URLs refreshed while open. Original PSD/source files stay in your external Drive link.
- **Browser cookies:** authentication sessions only. Business data does not use localStorage, IndexedDB, local JSON files, or cookies as its database.

All business tables use `user_id` RLS. Composite foreign keys also prevent linking a user's project, payment, or revision to another user's records. Database delete privileges are not granted to app users. Archive/restore preserves related records. Referenced image files cannot be deleted through the app's storage permissions. The database enforces one final thumbnail per project, with atomic selection.

## Backups

- Use [Supabase database backups](https://supabase.com/docs/guides/platform/backups) appropriate to your plan; enable point-in-time recovery if your recovery requirements call for it. Check retention and perform a restore drill into a separate project.
- Make periodic logical database backups with the Supabase CLI or `pg_dump`, following Supabase's current backup documentation. Store encrypted copies outside the project. Include the schema, data, and any required Auth records in your recovery plan; an ordinary public-schema-only dump is not a full account backup.
- **Database backups do not back up Storage image objects.** Back up the private `thumbnails` bucket separately using Supabase Storage/S3-compatible tooling. Preserve object paths so restored metadata still points to the right images.
- Settings → Your data exports clients, projects, and payments as CSV, including archived items. CSV is useful for business records but is not a full backup: it excludes account credentials, images, versions, revisions, and relational restore logic.
- Keep migrations, environment configuration in a secret manager, and deployment source under version control. Never store service keys inside CSV exports or source control.

## Validation

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm test:database
pnpm build
pnpm start
```

`test:database` executes the actual migration and PostgreSQL RLS/constraints using PGlite with minimal Auth/Storage schema fixtures. This is a development-only dependency, not the application's business database. It verifies two-user isolation, ownership spoofing, foreign keys, private storage rules, version numbering, atomic final selection, revisions, payments, and archive history.

### Live Supabase smoke test

Use a **disposable staging project** configured with the migration. Put its credentials in `.env.local`, add `SUPABASE_TEST_PROJECT=1`, and run `pnpm test:integration`. It creates two test users, confirms their emails administratively, exercises password credentials and username resolution, and checks real database/storage isolation. Test users and records remain for inspection. This is not an email-delivery test and must never run against a real client workspace.

### Before launch: manual live checks

1. Sign up with a deliverable email and a unique username. Confirm the email; test both login identifiers and logout. Duplicate usernames must fail.
2. Request a reset email, open it in the same browser, choose a new password, and verify the old password fails. Also test an expired link.
3. Create a client and project; upload three images, add a revision, change revision status, and switch the final version. Exactly one final must remain.
4. Record a payment, mark it paid, verify its paid date, then check CSV output. Confirm mixed currencies remain separate.
5. Close/restart Next.js and sign in again. Check that all records and uploaded images remain. This specifically validates your deployed Supabase configuration, not just the frontend.
6. Use the two staging users to run the integration test. Verify one cannot read, update, link, or access the other's records or images.
7. Inspect 1440, 1024, 768, and 390 px layouts, modal scrolling, mobile bottom navigation, and all three theme choices.

See `VERIFICATION.md` for checks actually completed in this build environment and checks awaiting your Supabase setup.

## Project structure

- `src/app`: Next.js routes, password/auth actions, callback, and session proxy integration.
- `src/components`: responsive workspace, entity forms, accessible native-dialog sheets, settings, private image previews.
- `src/lib`: server/browser Supabase clients, database loader, server validation, display/export helpers, and isolated preview data.
- `supabase/migrations`: versioned database schema and policies.
- `tests`: business rules, PostgreSQL policy tests, optional hosted Supabase smoke test.

## Known limits

- Supabase credentials, SMTP, and Vercel deployment are not configured by this deliverable. Hosted auth/email delivery, production persistence, and hosted RLS/storage checks must be verified after setup.
- This MVP loads the user's records in paginated database reads into one workspace for simple global search. For very large histories, add server-side search and paginated screens. It is not optimized for tens of thousands of records per account.
- Currency totals remain separate; no conversion, invoicing, or payment processing is provided.
- Preview changes are temporary. It is deliberately separate from the real workspace.
- Archiving does not cascade into projects or payments. Historical children stay available; archive those separately if desired.
- Settings email changes require Supabase confirmation. Profile/business saves and the Auth email change are separate operations; failures are reported so the user can retry.

Implementation follows the official [Next.js installation/deployment guidance](https://nextjs.org/docs/app/getting-started/installation), [Supabase cookie-based server auth](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs), and [password recovery documentation](https://supabase.com/docs/guides/auth/passwords).

## Contributing

Frame welcomes contributions from developers, designers, and creative professionals.

You can help improve the project by:

- Reporting bugs
- Suggesting new features
- Improving documentation
- Submitting pull requests
- Sharing feedback from real creative workflows

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines.

## License

Frame is released under the MIT License.

See the [LICENSE](LICENSE) file for details.

## Maintainer

Krishankant

GitHub: https://github.com/imkrishankant777
