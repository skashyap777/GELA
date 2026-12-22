# Godhuli · Evening hangouts in Guwahati
  
This is a project built with [Chef](https://chef.convex.dev) using [Convex](https://convex.dev) as its backend.
 You can find docs about Chef with useful information like how to deploy to production [here](https://docs.convex.dev/chef).
  
This project is connected to the Convex deployment named [`limitless-jaguar-907`](https://dashboard.convex.dev/d/limitless-jaguar-907).
  
## Project structure
  
The frontend code is in the `app` directory and is built with [Vite](https://vitejs.dev/).
  
The backend code is in the `convex` directory.
  
`npm run dev` will start the frontend and backend servers.

## App authentication

Godhuli uses Convex Auth with a username and password. Visitors can browse public Addas without an account. Hosting, join requests, comments, and feedback require signing in.

Configure each Convex deployment before enabling sign-in:

1. Run the installed Convex Auth setup CLI (`npx @convex-dev/auth`) with the intended development or production deployment selected. Confirm it configures `SITE_URL`, `JWT_PRIVATE_KEY`, and `JWKS`. Use `http://localhost:5173` for development and `https://godhuli67.vercel.app` for production.
2. To grant moderator access, have the moderators register, then copy their document IDs from the Convex `users` table into `GODHULI_MODERATOR_USER_IDS`. Use a comma-separated list for multiple moderators.

Usernames are case-insensitive and serve as private, fixed sign-in names. Members can generate a one-time recovery code under **Profile → Set up recovery code** and use it from the sign-in screen. Saving a replacement code invalidates the earlier one. Recovery signs out existing sessions.

### Admin access

Existing deployments can keep their legacy GELA-prefixed admin and moderator variables. The GODHULI-prefixed equivalents take precedence when set.

1. Create a dedicated Godhuli account with the admin username and a unique password. Use **Create an account** on the deployment you want to manage.
2. In that deployment's Convex dashboard, open **Data → users**, find the exact username, and copy its `_id`. In **Settings → Environment Variables**, set `GODHULI_ADMIN_USER_ID` to that ID. Set this separately for development and production. Convex Auth manages the password.
3. Sign in with the dedicated account and open **Menu → Admin**.
4. Generate a fresh Base32 secret locally with `node --input-type=module -e "import { Secret } from 'otpauth'; console.log(new Secret({size:20}).base32)"`. Add it manually to your authenticator as a time-based, 6-digit account with a 30-second period and SHA-1. Set the same secret in the intended Convex deployment as `GODHULI_ADMIN_TOTP_SECRET`. Keep it out of Git and use a different secret for each deployment. Once configured, Admin unlocks for 15 minutes and permanent deletion requires a fresh code. Permanent deletion is disabled until enrollment.

For admin recovery, use the Convex deployment owner account to rotate the authenticator secret and, if necessary, switch `GODHULI_ADMIN_USER_ID` to a new dedicated account. Confirm access with the new account before removing the old credentials.

Open **Members → Invite a member** to reserve a username and generate a 48-hour setup code. Share the username and code privately. The member enters both in **Create an account** and picks their own password. The panel shows a new code once. If it is lost, revoke the invite and generate another. Expired and revoked invitations reserve their usernames until an admin issues a new code.

Member suspension and Adda hiding can be reversed. Permanent deletion hides the target immediately, then removes dependent records in scheduled batches. The activity log retains actor and target identifiers and moderation reasons.

## Developing and deploying your app

Check out the [Convex docs](https://docs.convex.dev/) for more information on how to develop with Convex.
* If you're new to Convex, the [Overview](https://docs.convex.dev/understanding/) is a good place to start
* Check out the [Hosting and Deployment](https://docs.convex.dev/production/) docs for how to deploy your app
* Read the [Best Practices](https://docs.convex.dev/understanding/best-practices/) guide for tips on how to improve you app further

## HTTP API

User-defined http routes are defined in the `convex/router.ts` file. We split these routes into a separate file from `convex/http.ts` to allow us to prevent the LLM from modifying the authentication routes.

npm install
Then run:

npm run dev
## Publishing Godhuli

GitHub Actions builds the React app and publishes it to GitHub Pages when changes reach `main`. Check the Pages workflow in the repository's Actions tab, where you can also run it manually.

The workflow connects the frontend to the existing Convex deployment. To target a different deployment, set the public `VITE_CONVEX_URL` repository variable. Convex backend changes use the Convex deployment workflow separately.

Vercel also publishes the frontend from `main` at [godhuli67.vercel.app](https://godhuli67.vercel.app/). Verify registration and sign-in on the development deployment before releasing the frontend and backend together.
####
npm.cmd ci
npx.cmd convex dev --configure existing --team samudra-kashyap-679d5 --project gela --dev-deployment cloud --once
npm.cmd run dev
