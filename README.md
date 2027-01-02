# Cash Book website

The Cash Book app as a website, made for Safari on iPhone. People sign in with the same Cash Book login as on Android and Windows, and see the same books.

- `public/` is the whole site. Vercel serves it as it is, with no build step.
- `public/index.html` and `public/app.js` come from the phone app's `index.html`. Don't edit them by hand.
- `tools/port-from-app.mjs` makes them. It lists every change the website needs, and stops if a new app version no longer fits.
- `vercel.json` sets the security headers. The server address in it must match the one in the app.

## Landing page and the app's address

- `/` is the front door. Visitors see the landing page (`public/welcome.html`). So does anyone who has signed out, also in a browser that has used the app. People who are signed in go straight to the app, and so do browsers with books made without an account or changes not yet sent, home screen icons, and links from Rezgari's emails. Without internet, `/` is always the app, where it has been opened before.
- `/app` is the app. Someone signed out, with nothing in the browser, sees the sign-in page there, never an empty "Your businesses".
- `/welcome` is no longer an address of its own: it sends people to `/`.
- `public/welcome/door.js` decides who goes where at `/`. It looks for a signed-in account (`cb.auth`), books made without one (`cb.local.v1`), and, for an account kept in the browser (`cb.u.…`), its lists of things not yet sent (`cb.out.…`, `cb.held.…` and the others named there). If a release renames one of these or adds another such list, change it there too. If Rezgari's emails start using another kind of link, add it there too.
- `public/sw.js` keeps the app for use without internet under `/app`, and never keeps the landing page. `/` is asked from the network each time, so that `door.js` can decide. Only `/app` itself is saved as the app, so opening a plain file such as `/robots.txt` can't take its place. Raise the number in `CACHE` with each release, as before.
- `vercel.json` uses `routes`, because a file at `/` can't be replaced any other way. Don't add `headers` or `rewrites` beside them: Vercel refuses the mix.
- `manifest.webmanifest` still starts at `/`. Don't change its `id`, `scope` or `start_url`, or icons people already have would count as another app.
- The landing page is written by hand in `public/welcome.html` and `public/welcome/`. Names and amounts on it are samples. Nothing typed there is saved or sent.

## The sign-in page

- `public/signin/` shows the app's own Account form as a full page with **Sign in** and **Create account**. It holds no sign-in code: fields, checks, messages, "Forgot password?" and the confirmation email all stay in `app.js`. When phone number sign-in replaces the email form there, this page shows the new form. Its text in `signin.js` (`words`) and the field ids it keeps typed text for (`auN`, `auE`, `auP`) need a look then.
- `app.js` calls it once, just before it starts, and hands over the few things it uses. `tools/port-from-app.mjs` adds that call and the three lines in `index.html`. Don't add them by hand.
- It steps aside when someone signs in, or when books made without an account are in the browser. Those open as before, with the app's own sign-in window over them. Signing out ends on the landing page.
- **For the Android, Windows and iPhone apps, still to do with their next version:** signed out with nothing on the device, open on Sign in and Create account as a full page instead of an empty "Your businesses"; stay on that page after signing out (the apps have no landing page); keep opening books made without an account, and entries not yet sent, as now. Once the shared app source does this itself, take `public/signin/` and its lines in the port tool out.

## What Google may list

Only the landing page, at `https://www.rezgari.in/`. The app, sign-in, reset links and everything else stay unlisted. Keep it so with each release:

- `vercel.json` sends `X-Robots-Tag: noindex` for every path except `/` (and `/welcome`, which only sends people there), and for `/?reset=…`. Never put it back in the first route, which covers every path: the landing page would drop out of Google.
- `public/welcome.html` has no `robots` line. Its `canonical` line names `https://www.rezgari.in/`, so the vercel.app address counts as a copy of that one page.
- `public/index.html` keeps its own `noindex` line. `tools/port-from-app.mjs` writes it.
- `public/robots.txt` lets crawlers read everything. Don't hide pages there: a crawler that can't read a page can't see its `noindex`, and may list its address anyway.
- `public/sitemap.xml` names only the front address.
- `public/googled7a393818289fd95.html` is Google Search Console's proof that the site is the owner's. Keep it in every release, with its name and its one line unchanged: Google checks it again from time to time.

## Bring over a new app version

    CB_VERSION=1.17 node tools/port-from-app.mjs path/to/app/index.html

If the app's `lib/` files changed, copy them to `public/lib/` too.

## Settings outside this repository

Password reset emails open the website only if its address is allowed in Supabase, under Authentication, URL Configuration, Redirect URLs. Add the site's address followed by `/**`.

The key in `app.js` is the Supabase publishable key, which is meant to be public. Never put a secret key here.

## GST rates for the calculator
`public/gst-rates.json` holds the GST rates the calculator's buttons show, on the website and in the Android and Windows apps. Add a new set with the India date it starts from; keep the old one. Each set: 1 to 6 rates, each above 0 and at most 100, at most two decimals, no rate twice. Anything else makes the apps ignore the file and keep their last good list. Apps check about once a day.
