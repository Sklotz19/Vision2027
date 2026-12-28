# VISION 2027: launch guide

About 30 minutes, on a computer (not the phone). You type your own passwords; never send them in chat.

## Cost
- GitHub (stores the code): free.
- Supabase (sign-in and database): free plan, $0. It pauses a project after about a week with too little use; you can restore it from their dashboard. Pro is $25/month and never pauses. You don't need Pro to start.
- Vercel (hosting): Hobby plan, $0. Vercel limits Hobby to non-commercial, personal use. A private tracker for your own goals is personal, but once it holds your business's client records it may count as commercial; Pro is $20/month. Ask Vercel support if unsure. Hobby terms also let Vercel use content you upload there for AI training, so read them. Your entries are stored in Supabase.
- AI coach (later, Phase 3): Anthropic API, paid by usage, separate from a Claude subscription. Nothing to buy now.

## Step 1: Put the code on GitHub
1. Make an account at github.com.
2. Click **+** (top right) > **New repository**. Name it `vision2027`, choose **Private**, tick **Add a README**, create it.
3. Unzip the download. On the repository page: **Add file > Upload files**.
4. Open the unzipped `vision2027` folder, select everything *inside* it, and drag it onto the page. Replace the README if asked. Press **Commit changes**.
5. Check that `package.json` shows on the repository's first page.

## Step 2: Create the database
1. Sign up at supabase.com > **New project**. Name it `vision2027`, let it generate a database password (save it in your password manager), pick a US East region.
2. Open **SQL Editor > New query**. Open `supabase/schema.sql` from the folder in any text editor, copy all of it, paste, press **Run**. You should see "Success". Run it only once.
3. **Authentication > Users > Add user > Create new user**: your email, a strong password, tick **Auto Confirm User**.
4. **Authentication > Sign In / Providers**: turn **Allow new users to sign up** OFF. Now nobody else can make an account.
5. From the **Connect** button or **Project Settings > API Keys**, copy the **Project URL** and the **Publishable** (or legacy `anon`) key. Never use the `secret` / `service_role` key.

## Step 3: Put it online
1. Sign up at vercel.com with your GitHub account > **Add New > Project** > import `vision2027`.
2. Under **Environment Variables** add:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your Publishable key (this one is meant to be public)
3. Press **Deploy**. Copy the web address you get.
4. Back in Supabase: **Authentication > URL Configuration** > set **Site URL** to that address (for password resets).

## Step 4: Install on your iPhone
1. Open the address in **Safari**.
2. Tap **Share > Add to Home Screen > Add**.
3. Open it from the icon and sign in. On your computer, just visit the same address.

## If something breaks
- "Setup needed": the two variables are missing or misspelled. Fix in Vercel > Settings > Environment Variables, then Redeploy.
- "Couldn't reach your data": the SQL in Step 2 didn't run, or Supabase paused the project.
- Anything else: screenshot it and send it to Claude.

# Development checklist

## Phase 1: built and tested
- [x] Sign-in, database with per-person row security, automatic saving
- [x] Today screen: top three, morning routine, non-negotiables, weekly items, execution score
- [x] Quick add (priority, goal number, habit)
- [x] Goals: milestones, required and actual pace, ahead / on track / behind
- [x] Habits: daily and weekly, streaks that forgive one miss, pause, excuse, trends
- [x] Editable score weights and step goal, light and dark, backup download
- [x] Installable app files (icon, home-screen mode)

## Not yet checked (needs your accounts and phone)
- [ ] Run against your real Supabase project and Vercel
- [ ] Install and use on your iPhone
- [ ] Password-reset email

## Limits today
- Offline, the app can open but cannot load or save your data.
- The backup is a download only; there is no restore button yet.

## Still to build
- [ ] Phase 2: sales (Work tab), business, finances, fitness, mannequin and workouts, nutrition, reading, faith and relationships
- [ ] Phase 3: AI coach, Sunday review, critical path, forecasting and scenarios, decision simulator, search
- [ ] Phase 4: WHOOP, Google Calendar, GoHighLevel, health data (Apple Health needs a helper app), bank import, notifications, endurance module alongside fitness
- [ ] Phase 5: final testing and hardening

## Choices made for you (all editable)
- Sunday has no sales or workout habit.
- Goals run Jan 1 to Dec 31, 2027; savings target is the $30,000 low end.
- Pace compares you with a straight line to the target.
- Priorities and daily habits make up the daily score; weekly habits are tracked separately.

## For developers
`npm install`, copy `.env.example` to `.env.local`, `npm run dev`, `npm test`.
