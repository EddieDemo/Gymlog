# Gym Log

A training log that runs entirely in the browser. There's no server and no account: your data is stored on the device you use it on.

## Put it on GitHub Pages

1. On github.com, create a new repository (for example `gym-log`). It can be private if your plan allows Pages on private repos; otherwise make it public. Your data is never in the repo, only the app.
2. Click **Add file → Upload files** and drag in every file from this folder: `index.html`, `styles.css`, `app.js`, `sw.js`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`. Commit.
3. Go to **Settings → Pages**, set Source to **Deploy from a branch**, choose `main` and `/ (root)`, and save.
4. After a minute, open `https://<your-username>.github.io/gym-log/` on your phone.
5. In Safari, tap **Share → Add to Home Screen**. Open it from the home screen from now on. It works offline in the gym, and iOS is much less likely to clear its data.

## First run

- **Today** shows the next session (B4) with suggested weights. Tap **Start**.
- **More → Paste from Google Sheets** brings in your weigh-ins: select columns A and B on the Weight tab, copy, paste, Import.
- **More → Export backup** saves everything as a file. Do this every week or two until Sheets sync arrives.

## Updating the app

Upload the changed files over the old ones in the repo. The app checks for the newest version whenever you're online, so a reload (or closing and reopening it) picks up the change.

## Notes

- Data is per browser: Safari on your phone and Chrome on your Mac each have their own copy. Use Export/Import to move data between them.
- The rest-timer beep needs the phone's silent switch off. Phones can't alert web apps while locked, so the app keeps the screen on during a session (you can turn this off in More).
