# Setup guide: Student Timetable with Gmail sync

This guide sets up your own copy of the timetable. When it's done, college emails that mention a date (an extra class, a quiz, a deadline) appear on your timetable by themselves, with a notification on the dashboard.

**Time needed:** about 15 minutes.
**Cost:** nothing.

## How it works

```
Your Gmail ──► your copy of the script (runs every 15 minutes, on your own account)
                  │  reads emails with the label "Academic"
                  │  finds the date, time and room
                  ▼
               saves the event in your copy
                  │
Dashboard  ◄──────┘  (the shared website, connected to your copy with your own URL and key)
```

Everyone uses the **same dashboard website**, but each person has **their own copy** of the script. Your copy reads only **your** Gmail, and nobody else can see your events.

## Before you start

You need:

- your **college Google account** (the one your college emails arrive in)
- a computer with a web browser
- optional, for testing: a **second email account** to send yourself a test email from

Stay logged in to **only your college account** while doing this, or open a private window and log in there. If you're logged in to several Google accounts, Google sometimes picks the wrong one.

---

## Step 1: Make your own copy of the script

1. Open the template: **https://script.google.com/d/1AH0rTqISntfvpmrervF6ZuFYHwp3C7r3ge421r7VoTBpZnTrdA9Ywtw4/edit?usp=sharing**
2. In the left sidebar, click **Overview** (the ⓘ icon).
3. Click **Make a copy** (top right).
4. A copy named *Copy of Timetable Sync (template)* opens. Rename it to **Timetable Sync** by clicking the name at the top.

Everything from now on happens in **your copy**, not the template.

## Step 2: Run the first-time setup

1. At the top of the editor, choose **`firstTimeSetup`** in the function list.
2. Click **Run**.
3. Google asks for permission:
   1. Click **Review permissions** and choose your **college account**.
   2. You'll see *"Google hasn't verified this app"*. Click **Advanced**, then **Go to Timetable Sync (unsafe)**.
   3. Click **Allow**.

   > **Why it says "unsafe":** this is your own copy of the code, and Google hasn't reviewed it. That's normal for personal scripts. It asks to read your Gmail (to find dates), to run while you're away (the 15-minute sync), and to store data (your events).

4. When it finishes, look at the **Execution log** at the bottom. It shows:
   ```
   Setup done.
   Your key is: 3f9c1a7e-....
   ```
5. **Copy your key** and keep it somewhere private for Step 5.

What `firstTimeSetup` did for you:

- created your private **key**
- created the Gmail labels **Academic** and **Academic/DoneDates**
- started the **automatic sync** every 15 minutes

It's safe to run again: it won't create a second key or a second trigger.

## Step 3: Tell Gmail which emails matter (Important ones)

The script only reads emails that have the **Academic**  label. A Gmail filter adds that label for you.

1. Open Gmail with your college account.
2. Click the **filter icon** at the right end of the search bar.
3. In **From**, type your college email domain, for example `@<yourcollege domain>`. eg: @iiitdmj.com
   You can also use **Has the words**, for example `quiz OR exam OR "extra class" OR deadline`, or add a club's address.
4. Click **Create filter**.
5. Tick **Apply the label** and choose **Academic**.
6. Tick **Also apply filter to matching conversations**, so existing emails are included too.
7. Click **Create filter**.

**For testing (optional):** create a second filter with **Subject** `[TT-TEST]` that also applies **Academic**. Then any email with `[TT-TEST]` in the subject counts as a college email.

## Step 4: Turn your copy into a web app

This gives your copy a web address that the dashboard can talk to.

1. In the script editor, click **Deploy → New deployment**.
2. Click the ⚙️ next to *Select type* and choose **Web app**.
3. Set:
   - **Execute as:** Me
   - **Who has access:** Anyone
4. Click **Deploy**. If Google asks for permission again, allow it the same way as in Step 2.
5. Copy the **Web app URL**. It starts with `https://script.google.com/macros/s/` and ends with `/exec`.

> **Is "Anyone" safe?** Anyone could *reach* the address, but every request must include your **key**. Without it, the script answers `Wrong key` and does nothing.

## Step 5: Connect the dashboard

1. Open the dashboard: **https://atindrak.github.io/student-timetable/**
2. Open **⚙️ Settings**.
3. Paste your **Web app URL** (Step 4) and your **key** (Step 2).
4. Click **Save**, then **Test connection**.

The URL and key are saved **only in this browser**. On your phone or another computer, enter them once in Settings there too.

## Step 6: Test it

1. From **another email account**, send yourself:
   - **Subject:** `[TT-TEST] Seminar`
   - **Body:** `Seminar on Friday at 3 pm in LT-2.`
2. Leave the dashboard open. Within about 15 minutes, without reloading, you should see:
   - a banner: **🔔 1 new event from email**
   - the seminar on Friday, 3:00–4:00 pm, with the note `LT-2`

**Don't want to wait?** In the script editor, choose **`syncForReal`** and click **Run**, then click **Refresh** on the dashboard.
**`syncForReal`** --> this is present in Gmail.gs on the header section left of the Execution Log.

That's it, you're set up. 🎉

---

## Checking that the code works (optional)

In the script editor, open **`Tests.gs`**, choose **`runAllTests`** and click **Run**. The log ends with a summary, and every line should say `OK`:

```
OK    Dates (findDate):     46 / 46
OK    Times (findTime):     16 / 16
...
All tests passed.
```

The storage and web app tests add a few test events and delete them again at the end.

## Settings you can change

At the top of **`Gmail.gs`**:

| Setting | Default | What it does |
|---|---|---|
| `LABEL_NAME` | `'Academic'` | The Gmail label the script reads |
| `DONE_LABEL_NAME` | `'Academic/DoneDates'` | Added after an email is processed, so it's never read twice |
| `SKIP_OWN_MESSAGES` | `true` | Skips emails you sent yourself (like your replies). Set to `false` if you want to test with emails you send to yourself. |
| `MAX_THREADS` | `50` | How many email threads each search checks per run |

If you change a label name, run `firstTimeSetup` again so the new label is created.

## Troubleshooting

| What you see | What to do |
|---|---|
| **Wrong key** | Copy the key again from the Execution log (run `setup` to see it). Check there's no space or quote at the start or end. |
| **Couldn't reach your script** | Check your internet, and that the URL is the full `/exec` address. |
| **The script did not send JSON** | The URL is wrong, or it ends in `/dev` instead of `/exec`. Copy it again from **Deploy → Manage deployments**. |
| **No events appear** | Run **`debugSearch`**. It lists how many emails have the Academic label. If it's 0, your Gmail filter isn't labelling emails (Step 3). |
| An email appears under **"Couldn't read a date"** | The email didn't contain a date the parser understands. Click **Add manually** to add it yourself. |
| Dates are one day off | ⚙️ **Project Settings → Time zone** must be **(GMT+05:30) India Standard Time**. |
| **Busy, please try again** | The sync was running at the same moment. Try again in a few seconds. |
| Google emails you that the script **failed** | Open **Executions** in the left sidebar and click the failed row to see the error. |
| A Google sign-in page instead of the dashboard working | In **Manage deployments**, check that *Who has access* is **Anyone**. |

## Privacy and security

- Your copy reads **only your own Gmail**, and only emails with the **Academic** label.
- Your events are stored **inside your copy of the script**, not on the dashboard website.
- **Never share your URL and key together**: not in chats, screenshots or on GitHub. Together, they give full access to your events.
- **If your key leaks:** in ⚙️ **Project Settings → Script Properties**, delete `API_KEY`, run **`setup`** to get a new one, and paste it into **Settings** on each device. The old key stops working immediately.

## Stopping or removing it

- **Pause the sync:** run **`removeTriggers`**. Run **`createTriggers`** to start again.
- **Stop the dashboard connection:** **Deploy → Manage deployments → Archive**.

## Good to know

- New emails show up within about **15 minutes**, because the script checks that often.
- If an email says a class has **moved**, it's added as a **new** event. Use **Undo** in the banner or delete the old event yourself.
- Cancelled classes are added with **CANCELLED:** at the start of the title, so you can see them.
- Emails without a date aren't added. They appear in the *"Couldn't read a date"* list instead.