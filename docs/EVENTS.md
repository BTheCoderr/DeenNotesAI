# Events and journeys

One list feeds the app and the website: `src/shared/events.ts`. It has Apple's event number, the address, dates, words, picture, priority and where Apple's event stands. What someone does inside each journey is in `apps/mobile/src/lib/journeys/content.ts`.

Addresses are made from the list: `deennotes://events/<slug>`, `<website>/events/<slug>`, and `https://apps.apple.com/us/app/id6767057471?eventid=<number>`.

## Before each release
0. `docs/EVENT_APPROVALS.md` lists every ayah, question and picture, and which ones still need the owner's yes. It is made from the code. Record a yes in `apps/mobile/src/lib/journeys/approvals.ts`.
1. Compare the dates in the list with App Store Connect. They are planning dates. `badge` and `purpose` are empty until someone reads them there.
2. Set `publication` to `published` only once Apple shows the event. Until then, and after it ends, the website uses the normal App Store page.
3. Submit an event only when a version with these pages is in the App Store. Build 29 and everything before it has no event pages.
4. When that version is out, set `SHOWS_UPCOMING_APP` to `false` in `src/lib/app-download.ts`. The website then shows "Open in DeenNotes".

## Two kinds of dates
The campaign dates are fixed, in New York time. A Ramadan journey also reads the person's own prayer calendar, with their Hijri correction. If their Ramadan begins before the campaign or ends after it, the journey is open for that time too. Nobody's Ramadan is typed in here.

While the Last Ten Nights is on, it goes first on Today. The Ramadan Companion stays open on the Journeys page. This is `priority` in the list; 100 or more goes ahead of a journey someone is already in.

## Adding a campaign or a picture
- Campaign: add an entry to the list and its days to `content.ts`. Get the ayahs approved. The tests check length, links and ayah numbers.
- Picture: save `<slug>.jpg` (1600 by 900) and `<slug>-tall.jpg` (900 by 1600) in `public/events-art`, and `<slug>.jpg` (1080 wide) in `apps/mobile/assets/events`. Then set `artwork` in the list and add the line in `apps/mobile/src/lib/journeys/art.ts`.

## Previews
Development builds only: `/internal/journeys` sets a pretend date and a place in any journey.

## Universal links (prepared, switched off)
These let `https://deennotesai.netlify.app/events/<slug>` open the app. `deennotes://` keeps working either way. The Team ID is not in this repository, so it has to come from the Apple Developer account.
1. Apple Developer, Identifiers, `io.deennotes.app`: turn on Associated Domains.
2. Remake the signing profile. The old one does not have the capability, and a build with it fails.
3. On Netlify, set `APPLE_TEAM_ID` and deploy. `/.well-known/apple-app-site-association` answers "not found" until then. It covers `/events/*` only, so sign-in links stay in the browser.
4. Build the app with `DEENNOTES_UNIVERSAL_LINKS=1`. This needs a new native build, not an update over the air.
5. Test on an iPhone from Messages and Notes. A link tapped inside the same website stays in Safari, which is how iOS works, so the button there uses `deennotes://`.
