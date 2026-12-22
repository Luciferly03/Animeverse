# ANIMEVERSE mixed-age privacy and child-safety implementation plan

**Status:** Engineering plan — not implemented and not a legal opinion  
**Prepared:** 22 December 2026  
**Product direction:** Mixed-age anime discovery and community platform; do not impose an arbitrary 18+ ban.

## 1. Non-negotiable principles

1. Do not represent ANIMEVERSE as legally compliant or lawsuit-proof based on this plan.
2. Do not treat a date-of-birth field, self-declared age, parent email address, or unchecked checkbox as verifiable parental consent.
3. Do not collect Aadhaar numbers, identity-document images, biometrics, or other high-risk identity evidence ourselves for age/guardian verification. Evaluate a suitable authorised verification route with India privacy counsel and a vetted provider.
4. Do not expose date of birth, age, guardian identity, consent evidence, or private account details in public profile/search/friend RPCs.
5. Do not add targeted advertising, behavioural profiling/monitoring of children, session replay, or third-party ad pixels. Any proposed exception requires a documented legal and privacy review first.
6. Keep marketing email disabled unless a user has affirmatively opted in and a tested unsubscribe/suppression system exists.
7. Collect the least data needed, for a stated purpose, and define retention/deletion before adding a new data field.

## 2. Legal baseline to verify with qualified Indian counsel

The Digital Personal Data Protection Act, 2023 defines a child as a person who has not completed 18 years. The final DPDP Rules, 2025 include Rule 10 on verifiable parental consent and Rule 12 on restrictions relating to children's data, including tracking, behavioural monitoring and targeted advertising, subject to statutory exemptions.

The commencement notification phases provisions. The core processing provisions in sections 3–17 and most associated rules, including Rules 3 and 5–16, are scheduled to commence 18 months after publication of the 13 November 2025 notifications — 13 May 2027. Other provisions commenced earlier or have a one-year timeline. Confirm the current Gazette position and applicability with counsel before relying on dates or exemptions.

Official primary sources:
- DPDP Act and commencement schedule: https://www.indiacode.nic.in/bitstream/123456789/22037/1/a2023-22.pdf
- DPDP Rules, 2025: https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf
- Commencement notification: https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf

This is an engineering summary, not a legal interpretation. Counsel must confirm commencement, exemptions, cross-border/other-country requirements, intermediary obligations, consumer rules, and any sector-specific duties.

## 3. Required product and technical work

### A. Map data processing before changing onboarding

Create and maintain a data-flow inventory covering:
- Supabase Auth signup, email verification, OAuth, password reset, logs and metadata.
- Profile and private profile tables, date of birth, country/region, preferences and marketing opt-in.
- Library, ratings, reviews, friends, presence, referral links, messages and future community content.
- Cloudflare requests/logs, Supabase logs/backups, catalog API requests, image hosts and any future vendors.
- Browser localStorage/sessionStorage and service-worker caches.

For every item record purpose, data fields, recipient/provider, retention, deletion route, security controls and whether it is necessary before account creation.

### B. Age and guardian-consent architecture

Do not ship a DIY consent checkbox as a substitute for verification.

Before implementing:
1. Obtain counsel's written decision on age treatment, legal basis, exemptions and the exact verification requirements.
2. Select a vetted verification provider or legally acceptable mechanism. Confirm the provider's authority, data handling, security, subprocessors, retention, deletion, breach support and contract terms.
3. Design a pre-account or pre-processing age/guardian flow so the app does not create a normal account and process profile data first, then ask age afterwards.
4. Store only the minimum outcome and audit evidence needed (for example: verification status, method/provider reference, purpose/scope, timestamp, policy version, withdrawal state). Avoid storing raw identity documents or Aadhaar data.
5. Enforce access and processing decisions in trusted server-side code and database policies/RPCs. Client-side checks alone are bypassable.
6. Build guardian consent withdrawal, child account deletion, re-verification where required, and support escalation.
7. Test adult, child-with-verified-parent, child-without-consent, invalid/expired verification, withdrawal, account deletion, provider outage and data-access paths.

### C. Child-safe product defaults

- No public DOB, exact age, school, phone number or home location.
- Keep profiles private by default for new accounts unless counsel/product review approves another default; preserve explicit user choice and do not silently flip existing users.
- Review friend discovery, friend requests, referral links, presence, public collections and any future DMs/group chat for unwanted contact, blocking, reporting, rate limits and abuse response.
- Do not launch open DMs, voice rooms, location sharing or public user-generated content without a separate child-safety threat model, reporting/moderation process and escalation owner.
- Avoid engagement mechanics that pressure children to disclose personal data or spend money.
- Provide clear, age-appropriate privacy explanations and a reachable privacy/support contact.

### D. Marketing, analytics and third parties

- Keep product_updates_opt_in false by default and independent from account creation.
- Do not send campaigns until opt-in evidence, unsubscribe, suppression, sender identity and operational testing exist.
- Do not add analytics/ad pixels/session replay by default. If product analytics are later needed, assess data minimisation and child restrictions first.
- Maintain a live inventory of scripts, SDKs, fonts, network destinations, cookies and storage. Self-host fonts where practical.
- Review vendor contracts and data-processing terms before enabling a new provider.

### E. User rights and incident readiness

- Provide a clear route for access, correction, erasure, grievance and consent withdrawal as applicable.
- Verify requester identity without asking for passwords or OTPs by email.
- Define deletion across primary database, object storage, search indexes, analytics vendors and backup expiry; document lawful retention exceptions.
- Maintain an incident response playbook: contain, preserve evidence, assess affected data/users, notify affected people and authorities within applicable legal timelines, and record remediation.
- Keep a tested contact/escalation owner and a breach register.

## 4. Release gates

A mixed-age release is not ready to be represented as compliant until all applicable gates are evidenced:

- [ ] India privacy counsel reviews product model, DPDP commencement, exemptions and consent design.
- [ ] Data-flow and retention inventory is complete and matches production.
- [ ] Age/guardian verification is approved and implemented using a vetted mechanism.
- [ ] No child personal-data processing proceeds without the required verified consent or a counsel-confirmed exemption.
- [ ] Server-side/database enforcement and negative tests prove the gate cannot be bypassed.
- [ ] Withdrawal, erasure and backup-expiry paths are tested.
- [ ] Public profile, search, friend and presence APIs disclose no private age/guardian data.
- [ ] Child-safety controls, reporting, blocking and moderation operations are staffed and tested before social features expand.
- [ ] Marketing and optional tracking remain off until their separate controls pass review.
- [ ] Privacy notice and terms are reviewed by counsel and match the live product.
- [ ] Incident response and support contact are operational.

## 5. Immediate safe work vs. work that must wait

**Can be done now:** maintain this data inventory, avoid new trackers/ads/session replay, keep marketing opt-in off by default, minimise fields, audit access controls, add security tests, and design abuse-reporting/blocking workflows.

**Must wait for counsel/provider decisions:** selecting the exact age-verification method, collecting guardian identity evidence, asserting a legal basis or exemption, deciding whether a child account can be activated before verification, and publishing claims that ANIMEVERSE complies with DPDP.

## 6. What this plan does not promise

No software change, privacy notice, consent record, or legal review guarantees that ANIMEVERSE cannot be sued, investigated, breached or receive a takedown request. The goal is to reduce foreseeable risk, meet applicable obligations, respond responsibly, and keep evidence of what the service actually does.
