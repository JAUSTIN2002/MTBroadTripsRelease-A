# NJ Road Trips — Release A prototype

Ride selection and ride creation, demoed with sample riders on two phones.

## What's in Release A

| Journey | What you can do |
|---|---|
| Temporary role page | Pick which sample rider you are on this phone (switch any time from the Rides page) |
| 01-B Create and publish a ride | Select trail → add riders + public/private → choose date, time, time zone, with weather → Share ride. The new ride appears at the top of Rides and invitations go out |
| 03-A Commit | Open a ride → Commit → "Ride committed" toast (4 seconds) |
| 03-B Uncommit | Open a ride you're committed to → Uncommit → back to Rides |
| 11-A Invitation | An invited rider sees a banner over any screen: Details, Commit, or dismiss |

Not in Release A (they show "comes in a later release"): Home, Trails, Coins, Profile tabs, the share icon, the map, credits.

## Getting it running for the two-phone demo

1. **Update the database.** Run `supabase/release-a.sql` once in Supabase (SQL Editor → paste → Run). It adds the columns, functions and read permissions the app needs. It keeps your existing rows and can be run again safely.
2. **Add your publishable key.** In `src/config.js`, paste the key from Supabase → Project Settings → API Keys (starts with `sb_publishable_`). Never use the secret / service_role key.
3. **Publish on GitHub Pages.**
   - Create a new **public** repository and upload everything in this folder (the `.github` folder too).
   - Repository **Settings → Pages → Source: GitHub Actions**.
   - After about two minutes the site is at `https://<your-user>.github.io/<repository>/`. Each later change you upload republishes it automatically.

Until step 2 is done, the app runs on sample data saved on that device only (a yellow bar says so).

## Demo script

1. Phone A: open the link, pick **Tara Bose**. Phone B: open the link, pick **Kiran Caan**.
2. Phone A: Start a new ride → pick a trail → tick Kiran → Next → pick a day within the next week (to show weather) → Share ride.
3. Phone B: the invitation banner appears within moments → **Commit**.
4. Phone A: open the ride — "1 rider + you are committed!"
5. Before the next demo: role page → **Reset demo**.

## Where things live

- `src/config.js` — the only file you normally edit
- `src/data/store.js` — all reading and saving (Supabase, or sample data)
- `src/data/sample.js` — sample data and placeholder values (marked PLACEHOLDER)
- `src/weather.js` — National Weather Service forecasts and the icon matching
- `src/index.css` — colours and sizes from your Figma variables
- `src/icons.js` — icons exported from the Figma components page
