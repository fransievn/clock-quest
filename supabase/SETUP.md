# Setting up parent accounts (Supabase)

Until you do this, Clock Quest works exactly as before and shows no account features.

1. **Create the project.** At supabase.com create a new project. Pick an **EU region** (for example Frankfurt) so children's data stays in Europe. Save the database password in your password manager.
2. **Create the table.** Project > SQL Editor > New query. Paste all of `supabase/schema.sql` and press **Run**. It should say "Success".
3. **Sign-in settings.** Authentication > URL Configuration:
   - Site URL: `https://fransievn.github.io/clock-quest/`
   - Additional redirect URLs: `http://localhost:8137` (for testing on your computer).
4. **Email sign-in.** Authentication > Providers > Email must be on. Parents sign in with a 6-digit code (or the link) sent to their email, with no passwords. "Confirm email" can stay on.
5. **Email templates (important).** Authentication > Email Templates. Edit BOTH **Confirm signup** and **Magic Link**. In each, show the code as well as the link, for example add this line:
   `Your Clock Quest code is: <b>{{ .Token }}</b>`
   New parents get the "Confirm signup" email the first time, returning parents get "Magic Link", so both must contain `{{ .Token }}` or the code box in the app will have nothing to type.
6. **Email limits.** Supabase's built-in email sender allows only a few emails per hour for the whole project. That is fine for testing. Before real families use it, add your own sender: Project Settings > Authentication > SMTP Settings (for example Resend or Brevo). Custom SMTP removes the low limit.
7. **Connect the app.** Project Settings > API. Copy the **Project URL** and the **anon public key** into `js/cloud-config.js` (`url`, `anonKey`). Fill `contact` with an email address parents can write to about privacy (shown in the Account tab). The anon key is meant to be public.
   **Never put the `service_role` key in the app or on GitHub.** It bypasses all protection.
8. Publish. The "Account" tab then appears in the Grown-ups corner.

What is stored: the parent's email, and for each child a first name (up to 24 letters), a picture choice and the progress data (stars, stickers, medals, bests). "My own" pictures and device settings stay on the device. Deleting the account in the app removes all of it.
