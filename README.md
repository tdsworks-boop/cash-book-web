# Cash Book website

The Cash Book app as a website, made for Safari on iPhone. People sign in with the same Cash Book login as on Android and Windows, and see the same books.

- `public/` is the whole site. Vercel serves it as it is, with no build step.
- `public/index.html` and `public/app.js` come from the phone app's `index.html`. Don't edit them by hand.
- `tools/port-from-app.mjs` makes them. It lists every change the website needs, and stops if a new app version no longer fits.
- `vercel.json` sets the security headers. The server address in it must match the one in the app.

## Landing page and the app's address

- `/` is the front door. Visitors see the landing page (`public/welcome.html`). People who already use Rezgari in that browser go straight to the app, and so do home screen icons and links from Rezgari's emails.
- `/app` is the app. `/welcome` always shows the landing page, for everyone.
- `public/welcome/door.js` decides who goes where at `/`. It looks for a signed-in account or books kept in the browser. If a release renames the browser's `cb.auth`, `cb.lastUser`, `cb.u.…` or `cb.local.v1`, change it there too. If Rezgari's emails start using another kind of link, add it there too.
- `public/sw.js` keeps the app for use without internet under `/app`, and never keeps the landing page. Raise the number in `CACHE` with each release, as before.
- `vercel.json` uses `routes`, because a file at `/` can't be replaced any other way. Don't add `headers` or `rewrites` beside them: Vercel refuses the mix.
- `manifest.webmanifest` still starts at `/`. Don't change its `id`, `scope` or `start_url`, or icons people already have would count as another app.
- The landing page is written by hand in `public/welcome.html` and `public/welcome/`. Names and amounts on it are samples. Nothing typed there is saved or sent.
- The whole site still asks search engines not to list it: `X-Robots-Tag` in `vercel.json`, and the `robots` line in `welcome.html`.

## Bring over a new app version

    CB_VERSION=1.17 node tools/port-from-app.mjs path/to/app/index.html

If the app's `lib/` files changed, copy them to `public/lib/` too.

## Settings outside this repository

Password reset emails open the website only if its address is allowed in Supabase, under Authentication, URL Configuration, Redirect URLs. Add the site's address followed by `/**`.

The key in `app.js` is the Supabase publishable key, which is meant to be public. Never put a secret key here.

## GST rates for the calculator
`public/gst-rates.json` holds the GST rates the calculator's buttons show, on the website and in the Android and Windows apps. Add a new set with the India date it starts from; keep the old one. Each set: 1 to 6 rates, each above 0 and at most 100, at most two decimals, no rate twice. Anything else makes the apps ignore the file and keep their last good list. Apps check about once a day.
