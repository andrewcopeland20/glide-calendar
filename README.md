# Glide Calendar

A self-contained web app. Everything it needs is in this folder. It only contacts other sites for calendar links you add and, if you connect it, your Google Calendar.
Calendars you import or link are stored in the browser on each device and are never uploaded. Connected Google calendars are read from and saved to your Google account.

## Put it on GitHub Pages

1. On github.com, create a new repository (for example `glide`). On a free GitHub account it must be **Public** for Pages to work. Only the app's code is public, not your calendars.
2. On the repository page choose **Add file → Upload files**. Drag in the *contents* of this folder (index.html, sw.js, manifest.webmanifest, jszip.min.js, and the `fonts` and `icons` folders), so that `index.html` sits at the top level of the repository. Commit.
3. Go to **Settings → Pages**. Under "Build and deployment" set Source to **Deploy from a branch**, Branch to **main** and folder **/ (root)**. Save.
4. Wait a minute or two, then open `https://YOUR-USERNAME.github.io/glide/`.

## Install it

- **Mac:** open the address in Safari, then **File → Add to Dock** (macOS Sonoma 14 or later).
- **iPhone:** open the address in **Safari** (not another browser), tap **Share → Add to Home Screen**.

Open the installed app once while online. After that it also opens offline.

## Using it

- **Add an event:** tap **+** (or press **N**) and type it the way you'd say it: "Dentist Thu 3pm at Main St", "Lunch with Sam Fri 12:30 @ Nopa", "Gym every weekday 7am", "Vacation 12/20 for 5 days". The line under the box shows what Glide understood before you add it. Without a time it's an all-day event; with a time and no day it's the next time that comes around.
- **Location and notes:** tap an event, then **Add location or notes**. A location opens in Maps when tapped, and web links in notes open too.
- **Repeating events:** tap an event and pick how often it repeats, and whether it stops on a date.
- **Back to today:** after half an hour or more away, Glide opens on today and the current time.

## Things to know

- The installed app has its own storage, separate from Safari and separate on each device. Import your calendars inside the installed app, on the Mac and on the iPhone.
- Data belongs to the address. If you later move the app to a different address (for example from GitHub Pages to a Raspberry Pi), import again there.
- To update: upload the new files over the old ones. The next time the app opens online it shows a **New version of Glide** button; tap it to switch.

## Make Glide your main calendar (Google)

Connect a Google account and Glide reads and writes its calendars directly, so every event you add, move, resize, rename or delete in Glide lands in Google within seconds. Any phone or Mac that shows that Google account in its Calendar app, and Siri, then sees it.

One-time setup in Google Cloud (on a computer, signed in to that Google account):

1. At console.cloud.google.com, create a project.
2. Enable the **Google Calendar API**.
3. **Google Auth platform → Branding → Get started**: app name, your email, audience **External**, agree to Google's policy, **Create**. Then **Audience → Test users → Add users** and add your own address.
4. **Clients → Create client → Web application**. Under **Authorized JavaScript origins** add `https://YOUR-USERNAME.github.io`. Under **Authorized redirect URIs** add the app's exact address with the trailing slash, e.g. `https://YOUR-USERNAME.github.io/glide-calendar/`.
5. Copy the Client ID. Paste it into **Google** in Glide's drawer and tap **Connect**, or put it in `GOOGLE_CLIENT_ID` in index.html so every device has it.

Things to know:

- Glide asks for two permissions: view and edit events, and see your list of calendars. It can't share or delete calendars.
- It loads 3 months back and about a year ahead and refreshes every 2 minutes while open. After the first load it only asks Google for what changed, with a full reload a few times a day.
- Search covers titles, places and notes. It also asks Google for matches outside the loaded dates and shows those view only.
- Location, notes and repeating events are saved to Google too. When you change or delete one date of a repeating event, Glide asks whether you mean that date or the whole series; whole-series changes go straight to Google.
- Notes edited in Glide are saved as plain text, so formatting added in Google (bold, styled links) becomes plain words and web addresses.
- Google sign-ins in the browser last about an hour. Glide renews it with a quick trip to Google when you open it; if that needs you, a **Reconnect Google** button appears. Edits made meanwhile wait in the browser.
- While the Google Cloud app is in Testing, Google asks you to approve it again about once a week.
- Removing a Google calendar from Glide's list only hides it here. **Disconnect** keeps the events here as plain copies.
- Glide uses Google's browser sign-in redirect (the "implicit" flow), which Google lists as legacy; the token stays in this browser only.

## Keep Apple calendars in sync

Glide can follow a calendar link instead of a one-off import. It refreshes linked calendars when it opens and every 15 minutes while it's open.

1. On iPhone, open Calendar → **Calendars** → the ⓘ next to an iCloud calendar → turn on **Public Calendar** → **Share Link…** → **Copy**. Do this for each calendar you want.
2. In Glide, open the drawer, paste the link into **Link** and tap **Add**. Do this on each device, inside the installed app.

Things to know:

- A public calendar can be read by anyone who has its link. The link is long and random and Apple doesn't list it anywhere, but keep it to yourself. Turning Public Calendar off makes the link stop working.
- The links are saved in the browser on each device, never in this repository.
- Apple's version wins: make changes in Apple Calendar. Edits made in Glide to a linked calendar are replaced the next time that calendar changes in Apple Calendar.
- Only iCloud calendars have Public Calendar. A Google calendar's "Secret address in iCal format" works as a link too.

### If Glide says Apple blocked the link

Web pages can only read another site's files if that site allows it, and calendar servers usually don't. In that case Glide needs a relay: a tiny program that fetches the calendar for it. The relay only fetches iCloud and Google Calendar links, only answers this app's web address, and keeps and logs nothing. Two ways to run one; you need only one.

**Cloudflare Worker (free, works anywhere):**

1. Sign up at cloudflare.com, then open **Workers & Pages** → **Create application** → **Create Worker** → **Deploy**.
2. Click **Edit code**, replace everything with the contents of `relay/cloudflare-worker.js`, and click **Deploy**.
3. If Glide doesn't run at `https://andrewcopeland20.github.io`, change `ALLOWED_ORIGIN` at the top of the file to its address.
4. Copy the Worker's address (it ends in `.workers.dev`) into Glide's **Relay** field.

Cloudflare carries the calendar on its way to you, so it can see the link and the events in transit.

**Raspberry Pi with Tailscale (only your devices can reach it):**

1. Install Tailscale on the Pi, the Mac and the iPhone, signed in to the same account.
2. Copy `relay/pi_relay.py` to the Pi and run it: `python3 pi_relay.py`. To start it on every boot, add this line with `crontab -e`:

       @reboot python3 /full/path/to/pi_relay.py

3. On the Pi: `tailscale serve --bg --https=443 localhost:8787`
4. Put `https://<pi-name>.<your-tailnet>.ts.net` into Glide's **Relay** field.

Calendars only sync while the Pi is on and, on the iPhone, while Tailscale is connected.

## Run it on a Raspberry Pi instead

Copy this folder to the Pi, then from inside the folder:

    python3 -m http.server 8080

Open `http://raspberrypi.local:8080/` from a device on the same network (use the Pi's own hostname or IP address).
Over plain http the app works and can be added to the Dock or Home Screen, but it will not open offline, because browsers only allow offline support over https.

For https, and access away from home, install Tailscale on the Pi, the Mac and the iPhone, then on the Pi:

    tailscale serve --bg --https=443 /full/path/to/this/folder

and open `https://<pi-name>.<your-tailnet>.ts.net/`.
