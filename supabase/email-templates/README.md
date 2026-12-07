# NAMETS Supabase auth emails — setup

The SPA sends signup confirmations and password resets through **Supabase Auth**
(not Brevo). The code always builds those links from the canonical public
origin (`PUBLIC_SITE_URL`), never localhost. Two settings in the Supabase
Dashboard must match, otherwise Supabase silently falls back to its Site URL
(which defaults to a localhost address — the bug where confirmation links
pointed at localhost):

## 1. URL Configuration

Supabase Dashboard → **Authentication → URL Configuration**

- **Site URL:** `https://namets-web.muhammad-iliyasu2348.workers.dev`
  (replace with the final public domain when NAMETS moves to it)
- **Redirect URLs** (one per line):
  - `https://namets-web.muhammad-iliyasu2348.workers.dev/app/dashboard`
  - `https://namets-web.muhammad-iliyasu2348.workers.dev/app/dashboard?welcome=1`
  - `https://namets-web.muhammad-iliyasu2348.workers.dev/app/reset-password`
  - `https://namets-web.muhammad-iliyasu2348.workers.dev/app/login`
  - `http://localhost:3000/app/dashboard` (local dev only, optional)
  - `http://127.0.0.1:8000/app/dashboard` (local dev only, optional)

Set the same origin in the deployment environment:

```
PUBLIC_SITE_URL=https://namets-web.muhammad-iliyasu2348.workers.dev
```

## 2. Email templates (branded NAMETS emails)

Supabase Dashboard → **Authentication → Email Templates**

| Template | Subject | Body |
| --- | --- | --- |
| Confirm signup | `Marhaba! Verify your NAMETS email` | paste `confirm-signup.html` |
| Reset password | `Reset your NAMETS password` | paste `reset-password.html` |

The templates include the NAMETS crest
(`/static/images/logo/namets-mark.png` on the public domain), a
“Marhaba, welcome to NAMETS!” greeting personalised with the full name from
signup, and a fallback plain-text link. If the public domain changes, update
the logo `src` in both files to the new domain.

## 3. Instant dashboard after signup (recommended)

End-users land on their dashboard immediately after signup when
**Authentication → Providers → Email → "Confirm email" is OFF** — the SPA then
shows a "verify your email" banner on the dashboard instead of blocking them.
NAMETS tracks verification itself (`email_verified` on the user, set by the
NAMETS verification link below) and Site Settings → **Unverified Accounts**
controls what unverified users may do (subscribe / ask / tutorials / apply).

## 4. Optional: send from a NAMETS address

By default Supabase sends these emails itself (they arrive from a Supabase
sender, but with the branded NAMETS body above). To send **from** a NAMETS
address instead, configure custom SMTP under
**Authentication → SMTP Settings** — e.g. Brevo SMTP
(`smtp-relay.brevo.com`, port 587, your Brevo **SMTP login + SMTP key**, which
are different from the Brevo API key), sender e.g. `namets.notifications@gmail.com`.
This is optional; the branded templates work either way.

## Test

1. Sign up with a disposable email on the public site.
2. The signup page shows the “Marhaba — welcome to NAMETS” waiting panel with a
   resend button (60s cooldown).
3. Open the email: the verify button must point to the public HTTPS domain.
4. Clicking it lands on `/app/dashboard?welcome=1` with the
   “Email verified — Marhaba, welcome to NAMETS!” banner.
