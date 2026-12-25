# Cash Book website

The Cash Book app as a website, made for Safari on iPhone. People sign in with the same Cash Book login as on Android and Windows, and see the same books.

- `public/` is the whole site. Vercel serves it as it is, with no build step.
- `public/index.html` and `public/app.js` come from the phone app's `index.html`. Don't edit them by hand.
- `tools/port-from-app.mjs` makes them. It lists every change the website needs, and stops if a new app version no longer fits.
- `vercel.json` sets the security headers. The server address in it must match the one in the app.

## Bring over a new app version

    CB_VERSION=1.17 node tools/port-from-app.mjs path/to/app/index.html

If the app's `lib/` files changed, copy them to `public/lib/` too.

## Settings outside this repository

Password reset emails open the website only if its address is allowed in Supabase, under Authentication, URL Configuration, Redirect URLs. Add the site's address followed by `/**`.

The key in `app.js` is the Supabase publishable key, which is meant to be public. Never put a secret key here.

## GST rates for the calculator
`public/gst-rates.json` holds the GST rates the calculator's buttons show, on the website and in the Android and Windows apps. Add a new set with the India date it starts from; keep the old one. Each set: 1 to 6 rates, each above 0 and at most 100, at most two decimals, no rate twice. Anything else makes the apps ignore the file and keep their last good list. Apps check about once a day.
