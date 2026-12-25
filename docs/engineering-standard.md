# ANIMEVERSE engineering standard

A feature is not complete because it renders once. It is complete when its behavior, permissions, failure modes, and recovery path have been checked.

## Definition of done

For every meaningful change, the author and reviewer should record:

1. **Behavior** — expected success path, empty state, invalid input, and error state.
2. **Authorization** — who can read, create, update, or delete the affected data; verify this at the database/API boundary, not only by hiding UI.
3. **Input safety** — validate untrusted input; render user content as text or sanitize it; never build SQL by concatenating user input.
4. **Secrets** — no service-role keys, private API keys, passwords, or tokens in browser code, commits, logs, or screenshots. The Supabase publishable/anon key is public by design and relies on RLS.
5. **Abuse resistance** — consider rate limits, pagination/size limits, replay/duplicate requests, and expensive operations.
6. **Failure handling** — handle timeouts, partial failures, retries, and duplicate submissions without corrupting data.
7. **Recovery** — identify what is backed up, how it is restored, and whether a destructive action can be reversed.
8. **Accessibility and mobile** — keyboard/focus behavior, labels, contrast, reduced motion, narrow-screen overflow, and touch targets.
9. **Verification** — run the relevant automated checks and test the real user flow. State clearly what was not tested.

## ANIMEVERSE release gates

- JavaScript syntax and whitespace checks pass on every pull request.
- Browser smoke tests pass against the deployed Worker after deployment.
- Supabase pgTAP tests pass against a local or staging database before production migrations.
- For privacy-sensitive changes, test with at least two separate accounts: owner, accepted friend, and non-friend; verify anonymous access separately.
- Review Cloudflare response headers and the actual canonical hostname, not just a preview URL.
- Confirm backup/restore procedures before changing account deletion, library sync, or other persistent data paths.
- Never claim a migration is applied, a production test passed, or a deployment is live unless the corresponding system confirms it.

## Security review checklist

- [ ] Authentication is required where intended.
- [ ] Authorization is checked server-side and in RLS policies.
- [ ] RPC execution grants are least-privilege.
- [ ] Security-definer functions use a safe, explicit search path.
- [ ] Private profile fields are not included in public projections.
- [ ] User-generated text cannot execute as HTML or JavaScript.
- [ ] Upload type, size, ownership, and storage path are validated.
- [ ] Rate limits and abuse controls are appropriate.
- [ ] No secrets are exposed in client bundles or logs.
- [ ] Backups and account deletion behavior are understood.
- [ ] Regression tests cover both allowed and denied access.

## Known operational boundary

GitHub migrations are source files, not live database changes. Cloudflare deployment does not apply Supabase SQL. Apply migrations through the approved Supabase migration workflow, preferably against staging first, then run database tests and two-account regression checks.
