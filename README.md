# STUDY MISSION — ستادي ميشن

منصة تنظيم مذاكرة لطلاب تانية بكالوريا (عربي RTL، هوية داكنة نavy/بنفسجي/دهبي).
Live: https://ahmed-el-tahawy.github.io/study-mission/

## Files

| file | what it is |
| --- | --- |
| `index.html` | the whole app: markup, styles, data layer, views, router. One file, no build step. |
| `og.png` | 1200×630 social preview image used by the `og:image` / `twitter:image` tags. |

Deploying is a commit to `main`; GitHub Pages serves the repo root.

## What is inside the app

- **Landing** at `#/` for visitors (features, tracks, steps, price, FAQ, support WhatsApp).
- **Auth** at `#/login` — phone + password, optional confirm-password and terms checkbox on signup.
- **Forgot password** at `#/forgot` — builds a prefilled WhatsApp message to support.
- **Student**: home (progress ring, focus timer, today's tasks, stats), plan, subjects, progress
  reports (day/week/month), quizzes, rank (level, badges, track leaderboard, alias), challenges,
  notifications, and settings (`#/settings`: name/track/specialty + password change).
- **Admin** at `#/admin`: students (status, reset a student's password after confirming their phone),
  subscriptions (approve/reject manual transfers, collection numbers, price/days), content, plans,
  quizzes, challenges.
- **Trial**: every new account gets two free days, created server-side on profile insert.
- **Demo switch**: the red "نسخة تجريبية" strip and the pricing-page note are both driven by the
  `trial_mode` row in `settings` (true = demo). Turning it off hides both.

## Backend

Supabase project `qygrfsuxzklmegmygorv`. The browser talks to PostgREST and GoTrue with the
publishable key; every table is protected by RLS, so the client can only read/write its own rows.
Auth is phone-as-email: `01xxxxxxxxx@phone.study-mission.app`.

Server-side logic (all `security definer`, all granted to `authenticated` only):

| function | does |
| --- | --- |
| `is_admin()` | role check used by every policy |
| `approve_payment(uuid)` / `reject_payment(uuid, text)` | manual transfer review → subscription row |
| `start_trial()` (trigger on `student_profiles`) | two free days for a new account |
| `admin_reset_password(uuid, text)` | admin sets a student's password (bcrypt into `auth.users`), audited |
| `update_my_profile(text, text, uuid)` | a student edits own name/track/specialty and re-syncs tasks |
| `set_alias(text)` / `clear_alias()` / `leaderboard()` | leaderboard identity, computed per track |
| `challenge_progress()` / `challenge_standings(uuid)` | challenge numbers, Cairo-time windows |
| `submit_attempt(uuid, jsonb, int)` / `quiz_for_student(uuid)` | quiz grading happens on the server |
| `ensure_notices()` | daily task reminder + subscription-expiry notice |
| `notify(...)` + publish triggers | in-app notifications for plans, quizzes, challenges |

## Support

Every WhatsApp link is built from `WA_NUMBER` in `index.html` (`201043133649`, international, no `+`).
Change it in one place.

## Local preview

```bash
python3 -m http.server 8099
# then open http://127.0.0.1:8099/index.html
```

The page calls the live Supabase project, so a local preview writes to the same database.
