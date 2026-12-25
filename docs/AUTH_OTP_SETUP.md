# ANIMEVERSE email OTP setup

The signup client now uses Supabase email OTP verification (`verifyOtp` with type `signup`). The Supabase **Confirm signup** email template must render the numeric token; a confirmation-link template will not match this flow.

## One-time Supabase dashboard step

1. Open **Authentication → Emails → Templates → Confirm signup**.
2. Set the subject to **Your ANIMEVERSE verification code**.
3. Replace the body with the contents of `supabase/templates/confirmation.html`.
4. Save the template. Keep email confirmations enabled in Auth settings.
5. Keep the existing password-recovery template unchanged; password resets still use the secure recovery link.

The template uses Supabase's `{{ .Token }}` variable. Do not replace it with `{{ .ConfirmationURL }}`.

## Signup sequence

1. The user submits an email address. ANIMEVERSE creates the pending account with a random temporary password and `password_setup_required: true`.
2. Supabase emails a six-digit signup token.
3. ANIMEVERSE verifies it with `auth.verifyOtp({ email, token, type: "signup" })`.
4. The user chooses their permanent password.
5. Guided onboarding collects display name, unique handle, mandatory private date of birth, country/region, up to three favorite anime, and an optional avatar.

The OTP template is a dashboard configuration step and is **not** applied to the hosted Supabase project by a Git commit. Test signup, resend, expired/invalid code, password setup, and password recovery after saving the template.