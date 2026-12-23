# Supabase migration history reconciliation

The SQL in `202612230001_profile_privacy_hardening.sql` was applied directly to production on 2026-12-23 and verified before this file was added. **Do not execute this SQL again against production.**

After reviewing the file against the exact production-applied SQL, reconcile the version into Supabase migration history from the linked project:

```bash
supabase migration repair 202612230001 --status applied --remote
supabase migration list --remote
```

Run this only after confirming the CLI is linked to project `nytgvprcjydzargtyxau`. This records the already-applied version; it does not replay the SQL. The locked profile backups remain in place until the stability window has passed. Backup cleanup is separate and must not be bundled into this reconciliation.

The chat reactions/deletion migration is a new schema change and must be applied normally only after explicit production approval.
