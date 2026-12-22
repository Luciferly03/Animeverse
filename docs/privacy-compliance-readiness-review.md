# ANIMEVERSE privacy and compliance readiness review

**Review date:** 21 December 2026
**Scope:** Static review of GitHub source and first-party frontend/database implementation.
**Not covered:** Production Supabase settings or data, Cloudflare account configuration, provider contracts, live network traffic, legal advice, or a formal compliance assessment.

## Executive summary

The repository already has useful privacy foundations: date of birth is collected during account onboarding and stored in a private profile-details table; marketing opt-in is a separate optional checkbox whose database default is false; no Google Fonts, analytics pixel, or session-replay integration was found in the reviewed frontend entry points; and the site configures a Content Security Policy and security response headers.

The most important gap is age handling. The app collects a date of birth, but the reviewed onboarding flow validates only that it is a real date in the past. It does not classify age bands, stop or limit under-age accounts, obtain or record verifiable parental consent, or gate processing/features based on a guardian decision. A date-of-birth field by itself is not parental consent.

This is a source-code review, not a legal conclusion. The DPDP Act and Rules have phased commencement and applicability details; obtain India-specific legal advice before choosing an age threshold, parental-consent workflow, or launch date. Do not assume a checkbox or an 18+ declaration solves child-data obligations.

## Findings

### 1. Age and child-safety handling — HIGH PRIORITY

**Observed**
- sync.js onboarding asks for country/region and full date of birth.
- The client validates calendar correctness and rejects future dates.
- The date is saved as dob through updateProfile; the UI says it is private.
- The reviewed flow does not calculate an age band or branch for minors.
- The signup flow in auth.js creates a Supabase Auth account before profile onboarding asks for date of birth.
- No guardian identity verification, consent record, withdrawal flow, or child-specific processing restriction was found in the reviewed files.

**Risk**
Collecting a birth date is not the same as verifying parental consent. If children are within the intended audience, collecting email/account data before the age/consent decision may also mean processing has already begun before the app can apply the required controls.

**Recommended work before a public launch**
1. Decide, with qualified India privacy counsel, whether ANIMEVERSE is intended for adults only or for a mixed-age audience. Do not pick a threshold solely because it is easy to code.
2. Map which data is processed before and after onboarding (including Supabase Auth, logs, analytics if later added, and catalog/API requests).
3. If minors may use the service, design a genuine guardian-verification and consent flow, including a durable consent record, scope/purpose, timestamp, verification method, withdrawal, and deletion/retention handling.
4. Enforce the resulting decision server-side/database-side. A client-only age check can be bypassed.
5. Avoid behavioural tracking or targeted advertising to children unless counsel confirms a lawful basis and compliant design. Prefer not to add these features.

### 2. Marketing email consent and unsubscribe — MEDIUM PRIORITY / FUTURE FEATURE

**Observed**
- Onboarding has an optional product_updates_opt_in checkbox.
- The database migration defines this preference with NOT NULL DEFAULT false.
- The checkbox is not required to create an account.
- No marketing campaign sender, mailing-list integration, unsubscribe endpoint, or suppression-list implementation was found in the reviewed source.

**Risk**
The preference is a useful consent signal, but it is not a complete email compliance system. Do not send marketing email merely because an address exists or because a user has an account.

**Before sending marketing email**
- Send only to users with an affirmative, auditable opt-in.
- Include a working unsubscribe mechanism in every marketing message.
- Maintain a suppression list and apply opt-outs to all future campaigns.
- Identify the sender accurately and include postal/contact details required for the recipient's jurisdiction.
- Keep transactional/security email separate from marketing preferences.
- Confirm applicable Indian and recipient-country rules with counsel/provider.

### 3. Third-party scripts, fonts, analytics, and session replay — LOW CURRENT EXPOSURE; RECHECK ON CHANGE

**Observed in reviewed entry points**
- No Google Fonts request or remote font stylesheet was found.
- No Google Analytics, Meta Pixel, Microsoft Clarity, Hotjar, FullStory, or equivalent session-replay script was found.
- The app loads Supabase JS from jsDelivr and communicates with Supabase and the Tenrai catalog API. Catalog artwork can load from third-party image hosts.
- CSP allows required Supabase/Tenrai connections and remote images/fonts broadly.

**Recommendations**
- Keep fonts self-hosted if custom fonts are introduced.
- Require a privacy/security review before adding analytics, ad pixels, chat widgets, or session replay.
- Never record passwords, authentication screens, private messages, date of birth, or other sensitive fields. Prefer no session replay on authenticated pages.
- Narrow CSP source lists to actual providers used; avoid broad wildcards.
- Recheck real network requests in browser DevTools after every new third-party SDK.

### 4. Cookies, local storage, and privacy notice — MEDIUM PRIORITY

**Observed**
- The app uses localStorage/sessionStorage for preferences, library data, search history, and related client state.
- Supabase Auth is configured to persist and refresh sessions.
- The privacy notice describes browser storage and Supabase but does not provide a granular inventory of each key, purpose, lifetime, or clearing impact.
- No optional analytics/ad cookies were identified in the reviewed entry points.

**Recommendations**
- Maintain a storage inventory: key/cookie, purpose, first/third party, lifetime, and whether essential.
- Keep essential authentication/session storage distinct from optional tracking.
- If optional tracking is added, implement consent controls before loading it, with a real reject option and a way to change preferences.
- Provide a clear account-data export/deletion request path and explain what backups/logs retain and for how long.

### 5. Privacy policy and operational reality — MEDIUM PRIORITY

The existing Legal Center already describes account, profile, activity, technical data, providers, public/private data, retention, cookies/local storage, and a privacy contact. It should be reconciled against actual production configuration and updated whenever a new provider or data category is added.

Verify actual production data flows, retention periods, Supabase log settings, backup configuration, and account deletion process before representing them as implemented guarantees.

## Existing positive controls observed

- _headers and worker.js set CSP, X-Frame-Options, Referrer-Policy, and HSTS.
- CSP uses default-src 'self' and limits script sources to first-party plus jsDelivr.
- Profile privacy data is stored separately from the public profile projection.
- The marketing opt-in is optional and defaults to false.
- The app has a privacy/legal page and a contact address.
- No Google Fonts, analytics pixel, or session-replay script was found in reviewed first-party entry points.

## Release checklist

- [ ] Obtain India-specific legal review of age/child-data applicability and commencement.
- [ ] Decide adult-only vs mixed-age product policy.
- [ ] Map and minimize all data processing that occurs before age/consent decisions.
- [ ] Implement and server-enforce the approved age/guardian-consent workflow if required.
- [ ] Test under-age, adult, guardian-consent, consent-withdrawal, and deletion paths.
- [ ] Keep marketing opt-in false by default and auditably record changes.
- [ ] Implement unsubscribe and suppression before sending any marketing campaigns.
- [ ] Inventory all third-party scripts, fonts, cookies, local/session storage, and network destinations.
- [ ] Re-review every new analytics, chat, ads, or session-replay integration.
- [ ] Verify the live privacy notice against actual production providers, logs, backups, and retention.
- [ ] Test data export/deletion and document backup expiry.

## Files reviewed

- index.html
- auth.js
- sync.js
- legal.html
- _headers
- worker.js
- supabase/migrations/202612190005_add_account_region_and_updates_preference.sql
- supabase/migrations/202612200005_profile_security_hardening.sql
- supabase/migrations/202612200008_profile_privacy_and_least_privilege.sql

## Limitations

This review is based on repository source only. It does not prove which settings are active in production, inspect actual HTTP traffic, confirm Supabase RLS or backup configuration is deployed, or determine legal compliance. It is a technical readiness review, not legal advice.

## India DPDP commencement clarification (added 22 December 2026)

The Digital Personal Data Protection Act, 2023 defines a child as an individual who has not completed 18 years. The final DPDP Rules, 2025 include Rule 10 on verifiable parental consent and Rule 12 on children's-data restrictions, including restrictions concerning tracking, behavioural monitoring and targeted advertising, subject to statutory exemptions.

The commencement notification is phased. The core processing provisions in sections 3–17 and most associated rules, including Rules 3 and 5–16, are scheduled to commence 18 months after publication of the 13 November 2025 notifications (13 May 2027). Other provisions have earlier or one-year commencement dates. This is a summary of the published schedule, not a legal opinion; counsel should verify current Gazette status and applicability before launch.

Primary sources:
- DPDP Act and commencement schedule: https://www.indiacode.nic.in/bitstream/123456789/22037/1/a2023-22.pdf
- DPDP Rules, 2025: https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf
- Commencement notification: https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf

The recommended product direction is mixed-age access, not an arbitrary 18+ ban. However, the current app is not yet demonstrated to have a compliant age/guardian verification process. Do not treat the existing DOB field or a self-declaration checkbox as parental consent. A technical implementation plan is maintained in docs/mixed-age-child-safety-implementation-plan.md.
