# Quark: setup guide

This is a shared copy of Quark, a trading journal and toolkit for Indian markets. It is not connected to anyone's accounts. Follow these steps to run your own copy.

## 1. Firebase (sign-in and saved journal)

1. Go to https://console.firebase.google.com and create a project.
2. Turn on **Authentication** and enable **Email/Password** (and Google, optionally).
3. Turn on **Realtime Database** and note its URL, for example `https://your-project-default-rtdb.firebaseio.com`.
4. Under **Project settings → Your apps**, add a **Web app**, then copy the config object.
5. In `index.html`, replace these two lines near the top of the script:
   - `MASTER_FIREBASE_URL` with your database URL.
   - `FIREBASE_WEB_CONFIG` with your `apiKey`, `authDomain`, `projectId`, and `appId`.
6. Under **Authentication → Settings → Authorized domains**, add the domain your site runs on (for example `yourname.github.io`).

## 2. Host the site

1. Create a GitHub repository and upload `index.html`.
2. Go to **Settings → Pages**, choose the main branch, and save. Your site will be at `https://yourname.github.io/repo-name/`.

## 3. Optional: Dhan account view (Account tab)

Only needed if you use Dhan and want to see your positions, funds, trades, and ledger. Skip this section otherwise.

1. Generate an access token in your Dhan account.
2. In Cloudflare, create a Worker, paste in `dhan-proxy-worker.js`, and deploy it.
3. Add these variables under **Settings → Variables and Secrets**:
   - `DHAN_ACCESS_TOKEN` (Secret): your Dhan token
   - `DHAN_CLIENT_ID` (Text): your Dhan client ID
   - `FIREBASE_WEB_API_KEY` (Text): your Firebase `apiKey`
   - `ALLOWED_EMAILS` (Text): your login email
   - `ALLOWED_ORIGIN` (Text): your site's origin, for example `https://yourname.github.io`
4. In `index.html`, set `DHAN_PROXY_URL` to your Worker URL, then upload the file again.

Keep your Dhan token private. Never paste it into `index.html`, screenshots, or public issues. Dhan tokens expire, so you will need to replace the secret periodically.

## Notes

- Quark is for education and information only. It is not investment advice.
- Your data lives in your own Firebase project. Nothing is sent to the original author.
