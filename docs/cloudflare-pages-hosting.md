# Cloudflare Pages hosting for ANIMEVERSE

ANIMEVERSE's public site should be hosted on Cloudflare Pages so the free
`animeverse.aclclouds.online` subdomain can remain with ACL Clouds DNS. The
parent `aclclouds.online` zone is not in the ANIMEVERSE Cloudflare account,
so a Workers Custom Domain cannot be attached there. Pages supports a
subdomain managed by external DNS when the hostname is first associated with
the Pages project and then pointed at its `pages.dev` hostname.

## 1. Create the Pages project

In the Cloudflare dashboard:

1. Open **Workers & Pages** and choose **Create application → Pages**.
2. Connect the GitHub repository `Luciferly03/Animeverse`.
3. Set the production branch to `main`.
4. Choose **None** for the framework preset.
5. Set the build command to `bash scripts/build-pages.sh`.
6. Set the build output directory to `dist`.
7. Save and deploy.

The build script stages only the public website files into `dist/`. It
intentionally excludes the Supabase SQL migrations, tests, internal docs,
development configuration, and source-only files.

First verify the Pages deployment at the `*.pages.dev` address shown by
Cloudflare. Check the home page, sign-in, Socials, and public profile/collection
views before changing DNS.

## 2. Associate the custom domain in Pages

In the Pages project, open **Custom domains → Set up a custom domain** and add:

`animeverse.aclclouds.online`

Use the Pages dashboard flow before creating the DNS CNAME. Cloudflare requires
the hostname to be associated with the Pages project; a CNAME by itself is not
enough.

## 3. Switch only the website's root DNS record

In ACL Clouds → **My domains → animeverse.aclclouds.online → DNS**:

- Replace the existing `A` record with name `@` and value `76.76.21.21`
  with a `CNAME` record whose name is `@` and whose target is the exact
  `<project>.pages.dev` hostname shown by Cloudflare Pages.
- Leave the `_vercel` TXT record and the `www` CNAME unchanged during the
  initial migration. They are separate hostnames/records and are not required
  for the root hostname switch.

Wait for DNS and the Pages custom domain status to become active, then test
`https://animeverse.aclclouds.online` on both mobile and desktop.

## 4. Rollback

Do not delete the Vercel project. If the Pages site fails after the DNS switch,
restore the original ACL Clouds record:

- Type: `A`
- Name: `@`
- Value: `76.76.21.21`

This returns the root hostname to the existing Vercel deployment. Keep the
Vercel project available until Pages has been verified in real use.

## Notes

- The existing Worker remains available at
  `https://animeverse.animeeverse.workers.dev` as a separate preview.
- The Worker deployment workflow no longer tries to attach the ACL Clouds
  hostname. The public hostname belongs to the Pages project instead.
- The app's `_headers` file is included in the Pages output for CSP and
  security/cache headers.
- Cloudflare Pages Git integration automatically deploys new commits to the
  production branch after the project is connected.
