<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/7ae9c437-dfef-4346-bf67-11b4c4638036

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`


------------------------------------------------------------------------------------------


PG_HOST=localhost
PG_PORT=5432
PG_DATABASE=your_existing_database_name
PG_USER=postgres
PG_PASSWORD=your_password

To use them after cloning:
1, Run npm install in the project folder.
2,Install PM2 globally once (npm install -g pm2), 
3,since npm run deploy, npm run stop:bg, and npm run logs rely on pm2.
Configure your .env with your PostgreSQL settings (DATABASE_URL or PG_HOST, PG_PORT, PG_DATABASE, PG_USER, PG_PASSWORD).
------------------------------------git pull replease -----------------------------
git stash -u
git pull --rebase origin main


------------------------------------update redeploy--------------------------------
npm install
npm run build
C:\nginx\nssm.exe restart nexusmedia_v2
Get-Service nexusmedia_v2