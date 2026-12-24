# Putting My OS on the Play Store

Not needed to share the app: anyone can already use it at <https://myosarnav.duckdns.org> after steps 1 and 2.
Before sending it to Google, make the **Medicines & doctor** tab (`/life`) and **Investments** tab
(`/resources`) owner-only, because Google limits medical and financial apps to companies.

Work from top to bottom. Texts to paste are in [`listing.md`](listing.md), pictures in [`assets/`](assets).

## 1. Open the server to other people

On the server, in the My OS folder:

```bash
git pull && bash scripts/ops/open-signup.sh --review-code
```

It checks the server is ready, makes your review code, updates the app and checks that accounts can be made. If something is
missing it stops and changes nothing. Keep the review code it prints: Google's form needs it.

Test it: open <https://myosarnav.duckdns.org/sign-in> in a private window, choose "I have an access code",
and enter your code. You should land in an empty app, not in your own.

## 2. Let any Google account sign in

[Google Cloud Console](https://console.cloud.google.com) → your project → **Google Auth Platform → Audience**
→ **Publish app**. While it says "Testing", only the test users you listed can sign in. My OS only asks new
people for their name and email, so this doesn't need Google's long review. (If
Google offers verification for Calendar, Gmail or Drive, skip it: only your own account uses those.) In **Branding**, set the privacy
policy to `https://myosarnav.duckdns.org/privacy-policy`.

Test it with a second Google account.

## 3. Build the app file

On your PC, in PowerShell, from the project folder:

```powershell
pnpm install
pnpm --filter @myos/mobile cap:sync
pnpm --filter @myos/mobile cap:open
```

In Android Studio:

1. Try it on your own phone first (green Run button). Uninstall the old My OS from the phone if it refuses.
   Check: sign in, the back button, a reminder arriving, and airplane mode showing "You're offline".
2. **Build → Generate Signed App Bundle or APK → Android App Bundle**.
3. **Create new** key store. Save it as `myos-release.jks` **outside** the project folder, and choose a
   password. Alias: `myos`.
4. Choose **release** → Create. The file is `apps/mobile/android/app/release/app-release.aab`.

Back up `myos-release.jks` and its password somewhere safe. Every future update has to be signed with it.
For each new upload, raise `versionCode` by one in `apps/mobile/android/app/build.gradle`.

## 4. The developer account

<https://play.google.com/console>. One payment of about $25. Choose **Personal**, the type meant for students
and hobbyists. Google checks your ID and asks you to confirm an Android phone with the Play Console app. Your
developer name and a contact email will be public.

## 5. Create the app and fill in the forms

**Create app**: name `My OS: Daily Planner`, App, Free. Then **App content**, with these answers:

| Form                     | Answer                                                                                          |
| ------------------------ | ----------------------------------------------------------------------------------------------- |
| Privacy policy           | `https://myosarnav.duckdns.org/privacy-policy`                                                  |
| Ads                      | No                                                                                              |
| App access               | Some parts are restricted. Instructions are in `listing.md`; paste your review code there.      |
| Content rating           | Productivity/utility; answer No to violence, gambling, chat with strangers and so on            |
| Target audience          | 13–15, 16–17, 18 and over. Nothing under 13.                                                    |
| Health apps              | Activity and fitness; Nutrition and weight management; Sleep management. Nothing medical.       |
| Financial features       | None of the listed services: it's a notebook for spending, with no banking, loans or payments   |
| AI-generated content     | Yes, an optional chat that works only with the person's own AI key. Answers have a Report link. |
| Government app, News app | No                                                                                              |
| Advertising ID           | No                                                                                              |

**Data safety**: collects data, yes. Encrypted while sent, yes. People can ask for deletion, yes:
`https://myosarnav.duckdns.org/delete-account`. Nothing is
shared: the only data that leaves is what a person sends to an AI company with their own key, after the app
has told them what goes.

| Collected                                             | Why                        | Required?           |
| ----------------------------------------------------- | -------------------------- | ------------------- |
| Email address, user ID                                | Account, app functionality | Required            |
| Name                                                  | App functionality          | Required (any name) |
| Health info, fitness info                             | App functionality          | Optional            |
| Other financial info                                  | App functionality          | Optional            |
| Calendar events                                       | App functionality          | Optional            |
| Other user-generated content                          | App functionality          | Optional            |
| App interactions, diagnostics (the short server logs) | App functionality          | Required            |
| Other in-app messages (Ask AI chat)                   | App functionality          | Optional            |
| Device or other IDs (notification token)              | App functionality          | Optional            |

Then **Store listing** with the texts and pictures.

## 6. The 14-day test

A personal account made after 13 November 2023 can't go public until **at least 12 people have been in the
closed test for 14 days in a row**.

1. **Testing → Closed testing** → new release → upload the `.aab`.
2. Add testers by Gmail address. Ask 15 or more, in case some drop out.
3. Send them the opt-in link. They open it, press **Become a tester**, install, and stay opted in.
4. Ask them to really use it for a few minutes on most days, and note what they say. Google asks about it.
5. After 14 days: **Dashboard → Apply for production**.

## If Google says no

The email names the reason. The likeliest are:

- **Couldn't sign in**: check the review code still works, and is in App access.
- **Health or finance needs an organization account**: this rule is aimed at medical apps, banks, loans and
  trading, not water and spending notes, but a reviewer decides. Appeal with that explanation. If it's still
  no, take `/health` and `/finance` out of `START_PAGES` in `apps/web/lib/shell/pages.ts`, add them to
  `OWNER_PAGES`, and update the forms and listing.
- **Too much like a website**: point to the reminders, offline use and app sign-in.

## Closing it again

Remove `MYOS_OPEN_SIGNUP` and run the update script. Nobody new can join; existing people keep their accounts.
