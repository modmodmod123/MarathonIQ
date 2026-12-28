# Deployment

The app runs on Vercel, with Supabase as its database.

1. Set up Supabase as described in [SETUP.md](SETUP.md), including `supabase db push`.
2. In Vercel, import the GitHub repository. The framework is detected as Next.js and no build settings are needed.
3. Add the environment variables. Set `NEXT_PUBLIC_SITE_URL` to your real domain, with `https://`. `NEXT_PUBLIC_` values are built into the site, so redeploy after changing one.
4. Choose a function region close to your Supabase region.
5. Deploy, then add your domain.
6. Point the Stripe webhook, and the redirect address of each device service you use, at that domain.

`vercel.json` runs `/api/cron/daily` at 04:00 UTC every day. It syncs devices, prepares suggestions and notifications, and deletes data that has passed its retention period. Vercel sends `CRON_SECRET` with the request by itself. If the job does not run, suggestions and notifications still refresh on a runner's first visit of the day, but expired data is not deleted.

## Preview deployments

Give previews their own Supabase project and Stripe test keys. Never point a preview at production data.

## After each deployment

- Sign up with a new address, finish onboarding and open today's session.
- Open `/admin/system` and look for new errors.
- Send a test event from Stripe and check that it is answered with 200.

## Changing the database

Add a file with `npx supabase migration new NAME`, test it with `npm run db:reset` and `npm run test:integration`, then run `npx supabase db push`. New tables are closed to everyone until you add grants and policies, and an integration test fails until the new table is listed as private or shared.

## Going back

Vercel can restore an earlier deployment instantly. Database changes are not undone with it, so write migrations that the previous version of the app can live with. Turn on daily backups or point-in-time recovery in Supabase before launch.
