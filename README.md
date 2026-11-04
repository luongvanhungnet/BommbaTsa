# BoomBatsa

A responsive multi-service homepage, customer space, and separate administrator dashboard for `boombatsa.win`. Built locally with Vite, vanilla JavaScript, Cloudflare Workers, D1/R2, and Supabase Auth.

## Run locally

```powershell
npm install
npm run build
npx wrangler d1 migrations apply boombatsa-db --local --config wrangler.public.jsonc
npm run worker:public
```

Open `http://127.0.0.1:8787`. Production builds disable demo access. For the sample dashboard, run `npm run dev` and visit `/admin`; the sample view does not grant access to admin APIs. The dedicated admin Worker also verifies Access before serving its sign-in page or static assets. For frontend development with hot reload, use `npm run dev`; API requests require the Worker server instead of Vite alone.

Routes: `/`, `/services`, `/services/:id`, `/account`, `/login`, `/auth/callback`, `/admin`.

## Implemented

- Dark responsive homepage with original CSS artwork and externally hosted illustrative photos.
- Searchable and filterable catalog for Google Play games, YouTube, TikTok, Facebook, and apps.
- Service detail pages and browser-local favorites; authenticated favorites can sync to D1.
- Email signup/sign-in and Google OAuth via Supabase using PKCE. Google must be enabled in Supabase separately. Email confirmations use the configured callback URL.
- Admin password and TOTP challenge flow, separate public/admin Worker configurations.
- Admin analytics: period selection, audience activity chart, platform distribution, service interaction counts, and CSV export.
- Administrator-scoped drafts persisted in D1; live versioned publishing and history restoration with transactional audit logging. Development-only sample dashboard.
- Service title, description, and HTTPS destination editing through admin UI; live updates stored in D1 with an audit entry.
- Authenticated image-upload API for JPEG/PNG/WebP with 5 MB limits and signature checks. The UI does not yet include a media library.

## Connect production services

Production builds read `.env.production`. Only the Supabase URL and publishable key are exposed to the browser. Server secret keys and storage credentials are not needed by this Worker and are never bundled. Deployment still requires Cloudflare authentication and provisioned D1/R2 resources.

1. Create the Cloudflare D1 database and R2 bucket. Replace `REPLACE_WITH_D1_DATABASE_ID` in both Wrangler files with the same database ID.
2. Create a Supabase project using asymmetric signing keys. Enable Google OAuth. Set the site URL and allow `https://boombatsa.win/auth/callback`; add your localhost callback for development.
3. Use `.env.production.example` as a key-name reference. Supply `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in your private `.env.production`, then rebuild. Never expose a service-role or `sb_secret_` key.
4. Set `SUPABASE_URL` in both Worker configurations. Set `CF_ACCESS_TEAM_DOMAIN` (hostname only) and `CF_ACCESS_AUD` for the admin Worker.
5. Create a separate Supabase email/password account for the administrator and enroll/verify its TOTP factor using a secure provisioning process. There is no default password and no public admin registration. Add the account's exact user UUID to `staff_members` with role `admin`, active `1` using a trusted database operation.
6. Protect the entire admin Worker/hostname with Cloudflare Access; allow only designated staff. Access email must match the Supabase admin email. Keep preview URLs and workers.dev disabled. Verify Access protection before adding the production custom domain.
7. Run the migrations locally, review/back up production data, then apply them remotely using the public configuration. Add custom-domain routes for `boombatsa.win` and `admin.boombatsa.win` only when deployment is intended.
8. Use a separate admin Worker process with `npm run worker:admin` for integration testing; visit `http://127.0.0.1:8788/admin`. Real admin APIs still require valid Access and MFA sessions; there is no local authorization bypass.
9. Supply official service URLs in the dashboard or initially in `src/data.js`. Replace illustrative service names, imagery, and draft legal notices before launch.

JWT verification follows [Cloudflare's Access verification guidance](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) and [Supabase's JWT guidance](https://supabase.com/docs/guides/auth/jwts). Every admin API requires a valid signed Access JWT, valid signed Supabase JWT with correct issuer/audience/expiry, `aal2`, matching email identities, and active server-side admin membership. A frontend role claim never grants admin rights. Writes require the same Origin as the Worker. Private API responses use `Cache-Control: no-store`. Security response headers are applied by the Worker.

## Analytics definitions and limits

Preview numbers are fictional and explicitly marked **SAMPLE DATA**. Live analytics count authenticated first-party clicks from service detail pages, with a per-user limit of 30/minute. They do not collect platform-native subscriber counts, YouTube views, TikTok followers, Facebook insights, or Google Play revenue. Those need separate authorized platform integrations.

Live “Signed-in visitors” counts distinct users with recorded clicks. “New customer profiles” counts profiles created when customers first save a service during the selected interval. Anonymous browsing is not tracked. Revenue is disconnected and shown as zero with that label. Retention and session duration are sample-only; live values are unavailable. CSV exports include the mode and reporting period. Dates use UTC.

Homepage history and restoration are available in the Content tab. Each administrator has a private D1 draft. Blog CMS, full service creation/deletion, customer administration, and a media-library UI remain future work. No live platform API connectors or billing system are included.

## Verification

```powershell
npm test
npm run build
npx wrangler deploy --config wrangler.public.jsonc --dry-run
npx wrangler deploy --config wrangler.admin.jsonc --dry-run
```

Security tests use real ES256 signatures and an ephemeral local JWKS server to check valid tokens, forged signatures, expiry, account data scoping, public/admin isolation, missing Access verification, same-origin writes, and fail-closed missing configuration. The policy test checks every admin authorization gate independently.

Local migrations and HTTP smoke checks pass. Browser/native preview tooling was unavailable during implementation; visual layout, keyboard interactions, real OAuth/MFA, and device performance have not been verified. See `verification.json` for the recorded checks.


## Safe GitHub push and Cloudflare deployment

`.gitignore` excludes `.env.production`, all other real env files, credentials, signing keys, local databases, backups, build output, dependencies, and generated `.deployment/` files. Track only placeholder `.env*.example` files. Git hooks run the secret scanner; hooks are a local guard and CI independently scans candidates and browser artifacts.

```powershell
git config core.hooksPath .githooks
npm run check:secrets
npm test
npm run build
node scripts/check-secrets.mjs --dist
```

Before publishing, configure your Cloudflare authentication (`npx wrangler login` or a scoped API token in `.env.production`). Create/reuse `boombatsa-db` and `boombatsa-media` and put the database ID into `CLOUDFLARE_D1_DATABASE_ID`. Ensure the domain is active in the same Cloudflare account. Configure and verify Access for the admin hostname before deploying it.

```powershell
npm run deploy:check
npm run migrate:production
npm run deploy:public
node scripts/cloudflare.mjs check admin
npm run deploy:admin
```

The production migration command exports a backup into ignored `.deployment/` before applying migrations. Keep this backup securely. The deployment helper generates ignored configs with actual bindings and custom domains, leaving committed Wrangler templates credential-free. It deploys only the requested Worker, disables workers.dev/preview URLs, and refuses missing required configuration. It does not create an admin account, grant staff roles, enable Google, or configure Cloudflare Access automatically.

After selecting your own GitHub repository, add it as `origin` and push `main`; never push environment files. `.github/workflows/checks.yml` runs tests, secret checks, and a build. The manually triggered deploy workflow uses GitHub environment `production`: set its Cloudflare API token and Supabase publishable key as secrets and the other values from `.env.production.example` as variables. Provision the database and apply reviewed migrations before running that workflow. No server Supabase secret/storage keys are required on GitHub or Cloudflare for the implemented features.

The deployment token needs permissions for Workers scripts, D1, R2 as used, and the selected domain/routes in the intended account. Supabase project keys do not authorize Cloudflare deployments. Public launch still requires official service links and final business/privacy text.
"# BommbaTsa" 
