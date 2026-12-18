# Features

A tour of what Meter does, screen by screen. For why any of it is built the
way it is, see [ARCHITECTURE.md](ARCHITECTURE.md).

---

## Layout

```
src/
  domain/        Pure rules. No React, no storage, no clock.
    time.js        elapsed, running vs paused vs stopped, staleness
    money.js       earnings in minor units, formatting
    sessions.js    start / pause / resume / stop / recover / delete, billed vs idle
    projects.js    create, edit, remove, validate, on/off the clock, companies
    goals.js       period boundaries, progress, pacing
    tasks.js       task records, label matching, per-task totals, rates and prices
    taskState.js   a task's life: open, submitted, accepted, rejected
    settle.js      what submitting, answering and reopening do to the money
    terms.js       a project's rate and time limit, and how far a change reaches
    earnings.js    money with no duration, pay states, how a project pays
    payPeriod.js   a client's payday: cutoff, zone, the run a time falls in, and the list of clients
    payout.js      Upcoming payments: what lands on which day; its row builder (`forecastRows`) is shared with the history
    payouts.js     what you said about a payment: paid, cancelled, moved, partly received
    paylines.js    single lines of a payment marked paid or moved, on their own records, with the day they were paid
    payHistory.js  past paydays: paid, partly paid, cancelled, not answered; by payday, by company, totals per currency
    statementPeriod.js  the spans a statement covers (this month ... custom) as days, and the remembered choice
    paymentsCsv.js the payment history as CSV, one row per line of each payday
    performance.js windows, overlap splitting, trends, comparisons, rollups
    recent.js      Today's lists: what to restart, every day there was work
    rhythm.js      when in the day and week the work happens
    objectives.js  what you mean to do, estimates, today's focus
    todos.js       the general to-do list on Today
    csv.js         the line-item export
    merge.js       sync: last write wins, record by record, every list of records, the same winner on a tie on every device
    backup.js      how long since the ledger was last copied out
    prefs.js       synced preferences: one record per key, a default for each
    order.js       how lists are sorted: money ranked inside one currency, or in the display currency when every row converts
    fx.js          exchange rates as arithmetic: normalising the feed, converting cents, the currencies worth offering
    fxDisplay.js   what a total prints: one converted figure or each currency as earned, and why not
  fx/
    rates.js       fetching today's rates (two hosts, a timeout) and the per-device cache `meter:rates`
  sync/            Meter Sync. Nothing here imports React.
    changes.js     which records a device still has to send, the batches they go in, applying a batch, reconciling against a snapshot
    engine.js      one round: pull, push, now and then compact, against any transport; its statuses and retry waits
    crypto.js      HKDF, AES-GCM with AAD and padding, gzip, ECDH wrapping of the vault key, the secure-context check
    vault.js       making a vault identity on the device (key, device keys, token) before the relay knows of it
    vaultStore.js  what this device keeps under `meter:sync*`; never in the ledger or the JSON export
    codes.js       the recovery, join and invite codes (Crockford base32, checksums), with strict decoders
    pairing.js     the pairing protocol, both devices: open, request, the six digits, approve, unwrap
    qr.js          a QR encoder, hand-written, drawn as SVG
    relay.js       the HTTP transport to a relay: log, snapshot, devices, pairing, creating and deleting an account
    socket.js      the live connection: reconnect with backoff, closed while hidden, pings, entries applied directly
    relayConfig.js the built-in relay's address, who runs it, and the page links point to
    relayActions.js  creating, restoring and leaving an account, removing a device and taking a new key, the recovery code: the order of the steps that change what the device holds
    relayFragments.js  `#invite=` and `#join=` read from the address bar, then removed from it
    relayWords.js  every status and failure as a sentence a person can act on
  storage/
    store.js       the only module that knows where data lives
    settings.js    per-device choices that are not part of the ledger (theme, the Overview's last period, the Payments period, the rates cache)
  ui/              React components; all logic imported from domain/
    words.js       work vs off-clock wording, the only thing the flag changes
    TodayView      the Today tab: to-dos, today so far, and the days before it
    DashboardView  the Overview tab: what a day, week or month was worth (see dashboard/)
    payments/      the Payments tab: Upcoming payments, and the history of paydays
      PaymentsView.jsx     the tab: Upcoming payments on top, the history below, one payday open at a time
      History.jsx          the period filter, the By payday / By company switch and the totals for the span
      PeriodFilter.jsx     this month, last month, this year, last year, all, custom days; remembered on this device
      ByPayday.jsx         dates newest first with a subtotal per currency, month subtotals, Print and Export CSV
      ByCompany.jsx        one statement per company, per currency, with its paydays and lines
      HistoryRow.jsx       a payday's row: status, expected, received, difference, and its lines when opened
      Totals.jsx           the figures per currency, with the display-currency total beside them when live rates are on
      StatementSheet.jsx   the black-on-white statement that Print (and Save as PDF) produces
      Actions.jsx          the Print and Export CSV buttons, hidden on paper
      words.js             the status and difference wording, month names
    SettingsTab    the Settings tab: appearance, defaults, currency, companies and paydays, sync and backup (see settingsTab/)
    CurrencyContext.jsx  the display currency and the rates, for any total to ask what to print
    CurrencySwitch.jsx   the ▾ beside a total and its menu
    useMoney.js    summary figures in the display currency; `fxMoney.js` prints them with the ≈ and the rate date
    currencyNames.js  "EGP · Egyptian Pound", falling back to the code
    PaymentAnswer  the form that asks what happened to a payment
    ProjectView    one project: the meter, its tasks, its ledger, its settings (see project/)
    charts.jsx     stat tiles, the trend columns and the activity calendar
    App.jsx        the entry component: the ledger in React, sync, and the screen they sit behind
    app/           what App is built from, split out of it
      useStartup.js        loads the ledger and decides which startup banner shows
      useClock.js          the tick that moves `now`, once a second while a meter runs
      useWakeCatchUp.js    catches the clock up when the app is looked at again
      useHeartbeat.js      proof of life for a running meter, written without a stamp
      useOverLimit.js      says so when the running task crosses its time limit
      useRates.js          loads, refreshes and caches the rates while live rates are on; does nothing when off
      useRelaySync.js      Meter Sync in the app: the engine, the live socket, what triggers a round, presence; does nothing without an account
      backup.js            export, CSV, restore and downloading an unreadable ledger
      sessionActions.js    start, pause, stop, re-file, correct and add time by hand
      switchActions.js     switchMeter: move a running meter to another task, with its Undo notice
      useSwitchShortcuts.js  Alt+1 to Alt+4 switch the main running meter
      taskActions.js       edit tasks, and hand in, answer and reopen them
      moneyActions.js      earnings and pay states, and answering paydays
      projectActions.js    a project's schedule, terms, status and deletion
      objectiveActions.js  a project's objectives
      todayActions.js      the to-do list, and starting a session from Today
      navigation.js        opening a project on its tab, jumping to a session, and opening Settings
      companyActions.js    changing a client's payday from the Companies list, with Undo
      shared.js            ids, and reading a task prompt, which several actions share
      TopBar.jsx           the app name, the way back from a project, and the tabs
      UnreadableBanner.jsx the saved ledger could not be read
      AlreadyRunning.jsx   a session was ticking moments ago
      VolatileNotice.jsx   the browser is not keeping anything
      SaveFailedNotice.jsx a write did not reach storage
      RecoveryPrompt.jsx   close a meter left running by a crash
      PaydayNotice.jsx     the oldest passed payday that nobody has answered
      BackupReminder.jsx   a backup is overdue
    SortBar.jsx    the Sort row above a list: one button per order, a second click turns it round
    project/       the parts of one project's page
      ProjectFace.jsx      the meter: name, rate, figures, rail, prompts and controls
      ClosingSummary.jsx   what a finished project came to
      Goals.jsx            the session and overall goal bars
      TimeAtDesk.jsx       billed against idle, as a split bar
      TaskList.jsx         the By task section: sorting, picking, editing, settling
      Ledger.jsx           the session list: filter, selection, add time, rows
      SettingsSection.jsx  the Settings block that opens the panel
      format.js            how a clock time and a day are printed on this page
    settingsTab/   the sections of the Settings tab (not a project's settings, which are below)
      AppearanceSection.jsx  the theme switch, per device
      DefaultsSection.jsx    choices shared by every synced device: what the Overview opens on
      CurrencySection.jsx    live rates on or off, the favourite currencies, the display currency
      CompaniesSection.jsx   every client and its payday, each editable in place
      SyncBackupSection.jsx  Export backup, Restore, Export CSV, and the Meter Sync panel
      relay/                 Meter Sync's screens
        RelayPanel.jsx       which screen shows: not set up, create, recovery code, join, add a device, the account
        NotSetUp.jsx         the privacy notice, Create an account, Join from another device, Use my own relay
        PrivacyNotice.jsx    what the relay can and cannot see, and who runs it
        CreateAccount.jsx    an invite code, a device name, and the button
        RecoveryCode.jsx     the code in thirteen groups, with "I have saved it"; the new code after a format or key change
        RestoreAccount.jsx   restoring an account from its recovery code
        AddDevice.jsx        the QR and the typed code, the six digits, Approve and Deny
        JoinDevice.jsx       paste or type the code, the six digits, waiting for approval
        Account.jsx          status, Sync now, this device's name, the devices, show the code, leave, delete
        DeviceList.jsx       the devices and when each was last seen
        StatusLine.jsx       the sync state in words, live updates on or off, meters running elsewhere
        RelayPip.jsx         the footer's one-line sync state
        QrCode.jsx           draws the QR; parts.jsx holds the small pieces the screens share
    Settings.jsx   a project's settings panel, composed from `settings/`
    settings/      the parts of the settings panel
      form.js              the form's shape: what the inputs hold, and reading it back
      drafts.js            unsaved settings kept outside the panel, and the leave warning
      zones.js             the clocks a payday cutoff can be read on
      RateTerms.jsx        rate, time limit, acceptance reward, how far a change reaches
      CompanyPayday.jsx    the company and its payday schedule
      PayScheduleFields.jsx  the schedule's boxes and read-back, shared with the Companies list
      goalFields.jsx       the boxes a goal is set with
      ProjectState.jsx     counts as, when it pays and status: the immediate controls
      Danger.jsx           deleting a project, behind a second click
    dashboard/     the sections of the Overview
      PeriodHeader.jsx     the period control and its stepper
      Headline.jsx         what the period earned, its window, and the comparison
      TodayFocus.jsx       today's objectives across every project
      StatTiles.jsx        billed, idle, share, activity and the hourly rates
      Trend.jsx            the trend chart
      DeskTime.jsx         billed against idle for the period
      OffClockList.jsx     what was tracked off the clock
      UpcomingPayments.jsx overdue, confirmed and waiting paydays, and their answers (mounted by the Payments tab)
      PayLines.jsx         an opened payday's lines, ticked to mark paid or move
      Activity.jsx         the activity calendar with its scale and stepper
      WhenYouWork.jsx      the shape of the week and the day
      labels.js            period names, comparison wording, window dates
      model.js             the calendar, how far back it goes, and goal pacing
relay/             Meter's sync relay, deployed on its own to Cloudflare; nothing here is bundled into the app
  worker.js        the Worker (routing, CORS, size caps, the account-id check) and the two Durable Object classes
  vault.js         one account's side: log, snapshot, devices, pairing, quotas; plain logic over an injected `sql`
  registry.js      invites, the account cap, open sign-up and the admin settings, in the one registry object
  ids.js           account ids and the signed check that keeps junk ids from waking anything
  util.js          hashing, the constant-time compare, request parsing and validation
  wrangler.toml    the Worker's name, its two SQLite-backed objects, optional defaults for the caps
  README.md        the operator's guide: deploy, invites, stats, caps
scripts/build.mjs  bundles everything into one HTML file, and the web app beside it
scripts/relay-*.mjs  `relay:deploy`, `relay:init`, `relay:admin`, `relay:local`; their logic is in scripts/lib/
tests/             unit tests on domain and storage, integration tests on the built file
desktop/           optional Electron wrapper for a standalone .exe
tools/             Windows desktop-shortcut installer
```

The dependency rule is one-directional: `ui` imports `domain`, `domain` imports nothing. Swap React out and the rules layer is untouched. Swap `storage/store.js` for IndexedDB or an API and nothing above it changes.

---

---

## Today

The app opens on **Today**, because what you are doing and what to start next is why it gets opened. It holds a to-do list, one-click restarts of the last few things you ran, what today has come to per project, and every day there was work, newest first, seven at a time. A day with nothing in it is absent rather than empty.

Every figure there is work, computed the way the Overview computes the same day. Time off the clock is listed with its hours and never counted as earnings; a rejected sitting is struck through and a pending one says so, and each day says what is still pending after its total.

**The to-do list comes first**, above the day's figures, because what is left to do is what you open the app to see in the morning, before there are any. It is for anything, not only work: a to-do is a line and a tick box, and is no project's business unless you make it one. One that names a project offers **▶ start** on that project's meter — except while a meter is already going, since starting one would stop it, and on a paused or finished project, which takes no time. It measures nothing; that is what an objective is for. Ticked to-dos fold away under **Done · 3**, the latest first, where they can be unticked or cleared together with an Undo, so the list shows what is still left. A to-do whose project is removed stays on the list, unlinked.

A sitting that crossed midnight is listed under **each** day it touched, and each row carries that day's share of its hours and its money — *2h 00m of 3h 00m* under Monday, *1h 00m of 3h 00m · ran past midnight* under Sunday — so the rows under a day add up to its heading.

---

---

## Reporting performance

**Project cards** say more than their totals. Each has a **Start** button that starts the meter on the project without opening it (no task), and turns into **Stop** while it runs; where starting would stop a meter that is going, it says **Switch** instead, so a click that ends another meter is one that said it would. A paused or finished project has no button. Under what it **Earned**, a Work card shows what it is still **Owed** (overdue and coming, as the Payments tab counts it, with the overdue part and the next payday), its tasks as chips (*open*, *in review*, *done*, *rejected*, as the Tasks tab sorts them), and a footer with when it was last worked and a bar for each of the last 14 days. Every style draws the same card its own way.

**App icon.** **Settings → Appearance** offers eight icons, all keeping the gauge: *Jade* (the usual one), *Violet*, *Terminal* and *Barometer* (the Pocket, Console and Almanac marks), *Midnight*, *Sunset*, *Ocean* and *Paper*, or *Match style*, which takes the icon of the style in use. The pick is per device. It shows on the browser tab, on the desktop window, on a style's menu in place of its mark, and on Windows on Meter's own shortcuts — pinned to the taskbar, in the Start menu or on the desktop — since a pinned taskbar button shows its shortcut's icon (from desktop 1.16.1). The program file and a phone's home screen keep the icon they were installed with.

**Pocket's side menu** is a rail: each tab's icon with its name under it, in a shade of its own. **Expand** at its foot opens the full menu, and with a mouse it also opens while the pointer rests on the rail, over the page without moving it, closing when the pointer leaves. On a wide window it moves the page over and stays open, remembered on the device; on a narrower one (a laptop at 150%) it lies over the page and closes when a tab is picked or Escape is pressed. A phone keeps the bar along the bottom. Console's page sits in the middle of the window rather than against its rail.

**Work and Life** project cards carry a **Sort** row once there is more than one: *Added* (the order they came in, and the default), *Earned*, *Recently worked*, *Name* and *Time*; Life has no money, so no Earned. Clicking the order already on turns it round, and the Done list follows the same order. **Overview** reports every project at once for a chosen **Day**, **Week**, **Month**, **Year** or **All** of it. **Today**, **Work**, **Life** and **Settings** are the tabs beside it — the app opens on Today — and opening a project from any of them drills into its meter and ledger. The Overview opens on the period this device last looked at, unless **Settings → Defaults** names one, which every synced device then shares.

Pick the period, then step back through it with the arrows — last week, the month before. Forward stops at the present, because there is nothing recorded ahead of now.

Each period shows what it earned, billed and idle time with the change against the period before, the billable share of time at the desk, how many days (or hours, or months) saw work, a column chart of when the work happened, and a breakdown by project.

The change is like for like. A period still going is set against the one before **up to the same point** — this week so far against last week up to the same weekday and time, labelled *vs this point last week* — because a Wednesday's week against the whole of last week only ever says the week is not over. A period already over is compared whole with the whole one before it. The point a month earlier is the same day of the month, clamped to the shorter month, and every one of these instants is built from calendar fields rather than by subtracting milliseconds.

A year reads month by month rather than day by day — 365 bars two pixels wide are a texture, not a chart — and each month is one bucket of its own length, so February is never a gap.

Two panels on that page deliberately ignore the period control: **Targets** and **the activity calendar**. Both answer questions about *now* rather than about the period on screen.

Figures are derived by **overlap**, not by when a session started. A session running 23:30 → 00:30 is half an hour of one day and half an hour of the next, counted in each for exactly the minutes it spent there. That is what makes the numbers agree with one another: the daily bars always add up to the weekly headline, and no hour is ever counted twice or lost at a boundary. Period boundaries are built from calendar fields, so they stay correct across DST — including in zones where the clocks go forward at midnight and a local 00:00 simply doesn't exist that day.

Money is never added across currencies without a rate. By default, if you bill in two, each is totalled and shown on its own line, led by the currency most of the hours were worked in rather than by whichever number is bigger — EGP 300 is not more than $70. Every per-hour figure divides one currency's money by the hours worked in that currency alone, so each currency gets its own *An hour came to* and its own change; a chart column lists each currency's amount on its own line; and the figures that set projects against each other — how much rides on one, which paid best by the hour — appear only when the period's money is in one currency.

**One display currency, with live rates (off by default).** Turn on *Use live exchange rates* in **Settings → Currency** and a **▾** appears beside each headline total: Today's, the Overview's, the Work tab's *Earned across everything*, and a project's ledger total. It offers your favourite currencies and *As earned*, which is the behaviour above. Picking a currency sets one app-wide choice (it syncs), so every total switches together. A converted figure reads *≈ $166.39* with the rate date (*at 19 Nov rates*), or as a title where there is no room. It is computed fresh from the stored amounts through the day's rates and rounded to the cent, halves away from zero; stored money is never converted or rewritten.

What converts is every summary: totals and headlines, project cards, Today's project rows and the Recent day headings, the Overview's By project and By company figures with their pending and cancelled amounts, Upcoming payments' heading and each payday row's total, a project's Earnings heading, its per-task totals and its unearned figure. What stays in its own currency is every record (a session row, an earning row, a line inside an opened payday), rates per hour, goals, comparison changes, and anything that writes: answering a payment stores the row's own currency and cents, whatever is shown. With no usable rates (off, none fetched yet, or a currency the feed lacks) only *As earned* works, and the menu says which; a total with a currency missing falls back to showing each currency as earned.

The money sorts follow the choice. With a display currency and rates, *Earned* (Work cards, By project, By company), *An hour* (By company) and *Amount* (a project's Earnings and Sessions) rank by converted value as one group; if any row in the list has a currency the rates lack, the whole list keeps its grouping by currency, and converted and unconverted rows are never ranked together.

Rates come from a free public feed (the Currency API, CC0, by [fawazahmed0](https://github.com/fawazahmed0/exchange-api), no key), fetched from `cdn.jsdelivr.net` with `latest.currency-api.pages.dev` as the fallback, about once a day while the app is open. Only the request for the rates is sent; nothing from your ledger is. The last good rates are kept on the device and used offline, with their date. Rates off means the app never contacts either host.

---

---

## Pacing a goal

A goal with a deadline has two questions, and a progress bar only answers one. Half a weekly target is triumphant on Tuesday and a crisis on Sunday, and the bar looks identical either way.

So every goal that resets — weekly or monthly — also reports where it stands:

```
Delta Human Pref  this week            $765.00 / $1,260.00
[==============|==========------------------------------]
$225.00 ahead · 4 days left · needs $123.75/day
```

The mark on the bar is where the **finished days** say you should be. The fill either reaches it or falls short of it, so the standing is readable before the sentence is.

Pacing is measured against days that have **ended**, never against the fraction of the period that has physically elapsed. Elapsed-time pacing declares you behind at 09:00 on Monday for not having worked overnight, and makes the verdict depend on what hour you happen to open the app. Today counts as neither gone nor done: it is the first of the days you have left, because it is still yours to use.

That is generous early in a period, which is why the **required daily rate** is always there too. On Monday morning the drift cannot tell you anything — `needs $180/day` can.

Goals appear on the **Overview** under *Targets*, sorted by how many days' worth off the line each one is, so whatever needs attention is at the top. That panel deliberately ignores the period control above it: "am I on for this week?" is a question about now, and the answer must not change because you stepped the report back to look at last month.

A money target counts the work done: the clock's money and the money no clock measured — a bonus, an accepted item's price — alike, settled or still waiting on an answer, so a project paid per accepted item has a target that can move and a week of work under review does not read as a week of nothing. A goal is for keeping going, not for reporting what has landed; that is the headline's job. Only rejected money is left out. The Overview and the project's own page ask the same function, so the same week cannot read two ways.

A **lifetime** goal has no pacing — a target with no end cannot be late. Nor do session goals: a session has no deadline. Off-clock goals are paced on their own page rather than among work targets, because sleep is not a work target.

---

---

## The activity calendar

A year of days at the foot of the Overview, each shaded by how much time it carried. It answers the question none of the period views can: not what this week was worth, but what the year has actually looked like — the streaks, the gaps, the weeks that quietly went missing.

Its summary line leads with the **streak** — the run of consecutive days with something on them, because it is the one figure there you can still change today. A day that isn't logged yet doesn't break it: the line says *none today* rather than silently reporting a number that hasn't moved, since a live run that hasn't been extended and a broken one are different things to be told.

Work and off-clock time get **separate calendars**, switched with the toggle in the heading, and separate colour ramps: jade for work, the same quiet slate the rest of the app gives time you track but don't work. They are never shaded on one scale, because they are not the same quantity.

The shade boundaries are **quantiles of whatever is being shaded**, not fixed hour marks. Six hours is a full day of work and a short night's sleep, so one fixed scale would render one of the two as a flat wall of colour. That makes the boundaries arbitrary unless they are stated, so the legend spells out every one of them rather than saying "less" and "more" — each once: with only a few days on the calendar several quantiles land on the same day, and the legend then shows fewer shades rather than one boundary three times. Empty days are left out of the distribution — include them and a single busy week in a blank year sets every boundary by how often you did nothing.

Days are walked as calendar dates, not as 86,400,000ms steps. A week containing a DST shift is 167 or 169 hours long, and stepping by fixed milliseconds would slide the grid by an hour and eventually put a Tuesday in the Monday row. Each column is labelled with the month its **midweek** day falls in: the week of 31 Aug – 6 Sep is four-sevenths September, and going by the Monday leaves September unlabelled.

Where there is more history than one calendar holds, arrows in the heading step back a **whole grid at a time**, so a week belongs to exactly one view instead of straddling two. They stop where your records do rather than walking into empty years, and the heading names the span it is showing.

Like *Targets*, the calendar ignores the period control above it — it is context for everything else on the page, not another reading of the chosen week. Where 53 columns don't fit, it scrolls, opens on the most recent weeks, and keeps the day names pinned.

---

---

## Who the work is for

A project can name the company it's for, and the Overview then totals every project of that client together under **By company**.

```
BY COMPANY                                   2 companies
Northwind                                        $602.34
████████████████████████████████████████████████████
6h 42m · $90.00/hr · 97% of revenue · 2 projects

Lumen Labs                                        $15.87
██
2h 07m · $7.50/hr · 3% of revenue
```

Two figures there aren't available anywhere else. **What an hour came to** is the blend across every project and every task-level rate override for that client — a client who looks busy at $7.50/hr and one who looks quiet at $90/hr are not the same client, and this is what says so. **Share of revenue** is client concentration, the number that tells you how much of your income walks out of the door if one relationship ends.

Projects with no company are kept as their own row rather than dropped. Leaving them out would make the shares add up to less than the whole while looking like they added up to all of it.

The panel appears as soon as it groups anything: several clients, or one client carrying more than a single project — which is what a whole imported history looks like, forty projects under one name. The only case it skips is one company on one project, where it would just be the project's name again. Off-clock projects are never in it: sleep has no client, and it is certainly not unassigned revenue.

The company is free text with suggestions from what you've already typed, and rows are grouped by the name **folded** — case ignored, and spaces, hyphens and underscores read as one space — so *Northwind* and *northwind* are one client, shown in the spelling met first. It is a name until it needs to carry something; the first thing to need a record of its own was the payday (see *Getting paid*), and that record is keyed by the same folded name, so every figure here and the schedule agree on who a client is.

---

---

## Paused and done

A project is **running**, **paused** or **done**, set in its settings — never two of those at once, because two checkboxes could express a state that doesn't exist and then every reader has to decide what it means.

Both stopped states leave the **Targets** panel and refuse new time. A goal you aren't working towards is not news, it's a number that can only get worse; and a project you stopped shouldn't quietly resume because a Start button was still there. The refusal lives in the domain rather than only in the hidden button — starting a meter is the one action that *closes* whatever else is open, so a start that shouldn't have happened doesn't merely add a bad session, it ends a good one.

What separates them is what you're saying:

- **Paused** is "not now". The card stays exactly where it is, tagged, for work that's gone quiet for a month.
- **Done** is "finished". The card moves to a collapsed **Done** group at the bottom of the list, and the project page replaces its goals with a closing summary: what it earned, the hours, what an hour came to across the whole run, whether the goal was met, and the span it actually ran — taken from the work itself, so a project created in March and first worked in June ran from June.

Neither hides a minute of history. Both still appear in By project, By company, the calendar and every earnings total for the periods they actually worked. The hours happened and the money was real.

Whatever is already open can always be finished. Stopping a project refuses *new* time; it never strands a session that was running when you stopped it.

---

---

## Money the clock never measured

Not all work pays by the hour. A task can pay per accepted submission, a month can end with a bonus, a platform can settle an adjustment. That money is real and belongs in the totals — but it has no duration, and this app is built on money being *derived* from time rather than stored.

So it is a separate record rather than a session with the hours left blank. A session means "the meter watched this", and every figure leans on that: elapsed time recomputed from segments, money recomputed from rate × elapsed. A session carrying a stored amount and no segments would be a lie in the one place the app cannot afford one, and every reporting function would have to learn to skip it.

**Earned without the clock** on a project page takes an amount, what it was for (per accepted item, bonus, adjustment), a date, and optionally how many items it covers — because "6 × $500" is the fact and "$3,000" is only the consequence. Negative amounts are allowed; a clawback is a real thing.

### Two rates, because they answer different questions

Once money can arrive without hours, a single "per hour" figure stops meaning one thing. So both are shown:

```
AN HOUR CAME TO
$58.30/hr
$18.97/hr on timed work · 67% earned no tracked time
```

The first divides everything by the hours recorded. The second divides only the money a clock actually measured. Where nothing untimed was earned they are the same number and the second line is dropped rather than repeated.

---

---

## A time limit per task

Some platforms pay a task's time in full only up to a limit — two hours, say — and the time over it at a share of the rate, or not at all. Settings takes both: **Time limit per task** in hours, and **Time over it pays** as a percentage of the rate, where 0% means unpaid. A task can carry a limit of its own in its editor, which replaces the project's and keeps its share.

The line is drawn across a task's billed time in the order it happened: its sittings are laid end to end, and the minute their total reaches the limit is where full pay stops. A sitting that crosses it is split there, so a day's figure carries only that day's share of each side. Idle time does not count toward the limit, and work filed under no task has none. Nothing is stored as money: correct a sitting, or delete one, and the line moves with it.

Every money figure follows — Today, the Overview, the project page, Upcoming payments, goals and the CSV, whose note says why a row comes to less than its hours times its rate. The task's row says **2h 00m in full + 40m over the limit at 30%**, and so does the sitting that crossed it. An hourly bonus on acceptance pays the same share of its rate for the time over.

While the meter runs on a task with a limit, the strip above every screen counts down **1h 12m left at full pay**, and from the minute it is crossed reads **over the limit · 30%**. As it crosses it says so once, on screen and as a notification where the device allows one — asked for when the limit is saved, since a browser only asks while someone is clicking.

### How far a change reaches

Changing the rate or the limit asks one question before Save. **From now on**: tasks already handed in keep the terms they were handed in under, since that is when the platform judged them, and tasks still open take the new ones along with everything recorded from here. Work filed under no task keeps the rate it was recorded at. **Past included**: every task on the project is worked out again under the new terms, the ones already paid included, and a task with a rate or a limit of its own keeps it. That one moves figures already reported, so it can be undone in one step.

The limit is kept as a history of the terms in force and when each began, which is what lets a task handed in last month still find the limit it went in under after the limit changes.

---

## Pending, paid, cancelled

Work that only pays once someone accepts it is not earnings yet. A project set to pay **once accepted** starts every new session **pending** — from the moment the meter starts, not marked afterwards, because otherwise every figure counts the money first and corrects later.

The Overview leads with what has actually landed, and pending sits on its own line beneath it:

```
THIS WEEK · EARNED
$218.41
Sep 21 – Sep 27 · −92% vs last week
+ $250.00 pending
```

Conservative on purpose: the number you glance at should be money you have, or a rejected week reads as a good one.

**Sorting money never adds or compares two currencies without a rate.** *Earned* on the cards and the Overview, and *Amount* on a project's Earnings and Sessions, put the rows into one group per currency, the currency with most hours worked first (by code where there are no hours), and rank by amount inside each group, biggest first. A row with money in several currencies, such as a company, is placed by its biggest single figure and its currency; rows with no money sink to the bottom whichever way the sort points. On the Overview, **By project** offers *Time*, *An hour* (only inside one currency, as before) and *Earned*, and **By company** offers *Time*, *An hour* and *Earned*, opening on Earned; with one currency that is the order it always had, and the unassigned row stays last under every order. A project's **Earnings** list opens *Newest* and offers *Amount*, where deductions sort by their signed value and so come last; pending and cancelled lines stay in the list. The **Sessions** ledger opens *Newest* and offers *Amount*, valued as the rows show it, with idle and cancelled sittings at the bottom, and *Recent tasks*, which gathers the sessions under their task with a line naming it (its stage, how many sessions, how long), the task worked last first; selecting and the bulk actions work the same under each. **Hide done tasks** beside it leaves out the sessions of tasks handed in, accepted or rejected (a task picked to filter by still shows), and **Hide bonuses** on the Earnings list leaves out bonus lines but not their money in the total; both are remembered on the device. The **Earnings** list has *Recent tasks* and **Hide done tasks** too: lines gathered under their task (a line shared by several tasks under all of them, one with none under No task), the task worked or paid last first, and the lines whose tasks are all done left out; a line with no task is never hidden. A line's kind (*Per accepted item*, *Bonus*, *Adjustment*) can be changed by clicking it, so a bonus entered as something else leaves with the bonuses; a completion line keeps its own. The **By task** list offers *Recent*, the task worked last first, and its own **Hide done tasks**. Each list's switch is remembered on the device apart from the others'.

**Cancelled work keeps its hours and loses its money.** It is dimmed rather than deleted — the hours were still worked, and erasing the record would leave them in the ledger with no account of where their money went. It still counts in every time figure, and the project card, By project and By company name what it cost beside the hours (*$991.63 cancelled*), so hours against a zero read as a fact about the month rather than a broken app.

Most work moves between these states through its task's answer (see *Tasks and their answers*). **Mark paid** and **Mark pending** on rows ticked in the ledger stay for everything else, and where a mark would contradict the answer — paid on a rejected task's sessions, pending on an accepted one's — the bar says what the mark would claim and waits for *anyway*. Either can be meant; far more often it is a row ticked by mistake.

Absent means settled. Every session recorded before any of this existed counts exactly as it always did, so nothing already stored changed meaning and there is no migration. Only work genuinely waiting on someone else's decision carries a status at all.

---

---

## Tasks and their answers

A task has a life, in the words the platforms use: open, **submitted**, then **accepted** or **rejected**. Tick any number of tasks in the task list and move them through it together, because approval never arrives one task at a time.

The **Tasks** tab does the same across every project, in each style. A card shows its next move (**Hand in** while open, **Accept** and **Reject** while in review, **Reopen** once done or rejected); a move that records a time first asks for it, showing the default the task list uses, which can be changed before confirming. Tick cards, from any project and any column, and a bar offers every move that fits them, with one time box; left as it is, handing in records each task's own last sitting and an answer the minute it is given. One toast with one Undo covers the lot. Clicking a card still opens its project.

- **Submit** stops the clock on a task for good: no more hours can be recorded against it, by the meter or by hand, because the platform priced what it received. A meter still running on it stops at the click. Where the project pays as worked the hours count as earned from then; where it pays once accepted they stay pending, with the acceptance reward, until the answer.
- **Accepted** pays the hours and the task's reward. **Rejected** cancels both, while the hours stay on the record and in every time figure.
- **Reopen** gives a task back its clock. On an answered task it also puts the money back to pending until the task is accepted again; on one only handed in, the money stays where it is.

**Unpaid work.** Onboarding, a trial, or a fix nobody pays for can be marked unpaid. Tick **Unpaid work** in a task's editor and the task earns nothing at all: no hours, no hand-in price, no reward and no campaign. Handed in, it is done and waits on no review, and it stays out of Payments. Marking a task that was already handed in takes away what the app wrote for it, and lines you typed yourself stay; unticking it puts back what handing it in and its answer would have paid. On a paid task, select sessions and press **Unpaid time** to mark just those sittings: their hours earn nothing and are left out of an hourly reward, a campaign by the hour and a time limit. **Paid time** turns them back. Either way the time still counts as work in goals and stats.

Any task can be handed in, turned down or reopened, whatever the project pays and however. A task never has more than one acceptance reward: handing one in again after a reopen re-prices the reward it already had rather than writing a second beside it.

The time beside the buttons is when it happened, not when you tick the box. Until you type one, **Submit** records when the last sitting on the tasks ended — work is nearly always handed in as it is finished — and **Accepted** and **Rejected** record the minute you press them; type a time and every button records that instead. Both times can be corrected in the task editor afterwards. Which one decides a pay period, to the minute of the cutoff, depends on how the project pays: the answer's where it pays once accepted, the hand-in's where it pays as worked. The hints beside both say which.

---

### Making a rate boost or a company bonus

A project's **Settings → Bonuses → Add a bonus** also offers a **Rate boost**: pay per hour for a stretch of time, either **Replace with** a new hourly rate or **Add per hour** on top of the sitting's own, with a name (optional), a start (now to begin with), an end (optional) and the clock the times are typed on, **My time** or **UTC**; the end is read back in your own time, such as "Ends Sat 19 Dec at 01:59 your time". Every bonus kind also asks **Applies to**: **This project**, or **All <Company> projects** when the project has a company. A task bonus for this project is saved with the settings, as always. A rate boost, and a task bonus for a whole company, belong to no project's settings, so they are saved the moment **Add bonus** is pressed, and the form says so. Underneath, the campaigns reaching this project, its own and its company's, are listed in a line each ("$150/h instead of the rate · ends Sat 19 Dec 01:59 · this project") with a **Delete** that has an Undo. While a boost is counting for the running sitting, a badge reads **Bonus rate $150/h** on the running card and strip and on the project's timer, and the timer wears it: a gold edge round the card, the money in gold with "+$50.00 from the boost" (what the boost has added to this work session) on the Now card, and under the timer a bar that runs down with the boost's name and "2d 1h left", turning coral in its last hour. A boost with no end has no bar and its badge says "no end"; the strip's badge shows the rate, the rest on hover. None of it is shown for idle time, off-the-clock or per-item projects, a day or task left out of the boost, or once the boost is over. On a phone the badge keeps the rate and drops the time left.

**Counts** says what a boost pays for. *Hours worked while it runs* (the default) boosts the time on the clock inside the window. *Tasks handed in while it runs* boosts every hour of a task handed in inside the window, whenever those hours were worked; a task not handed in yet is shown at what it would earn if handed in this instant (the boosted rate while the boost runs, its normal rate once it is over), and the timer says "Bonus rate $150/h if handed in". Counting hand-ins, a day left out in Manage is the day a task was handed in.

A rate boost's times can be typed on **My time**, **UTC**, or a named clock: Pacific, Mountain, Central or Eastern US time, UK, Central Europe or India. A named clock follows its own summer time (Pacific is PST in winter and PDT in summer), and the end is always read back in your own time too.

Everything a campaign was made with can be changed later with **Edit**, in Manage or beside it in the project's settings: its name and amount, Replace or Add, what it counts, its start, end and clock, and whether it is for one project or the whole company (a task bonus: per task or per hour, on acceptance or hand-in, when it arrives and its days). Days, tasks and projects left out stay left out. A task bonus's lines already written keep their amount; untick a task in Manage and tick it back to pay it again at the new terms.

### The Bonuses tab

Bonuses have a tab of their own in every look, with a coins icon in Pocket and Console (Pocket's rail, and under **More** on a phone; **Bonus** in Console). While a rate boost runs the tab wears a small gold dot, seen from every screen (on **More** on a phone), which beats gently in Full motion. Three tiles sit on top: **Earned from bonuses** (all time, in your display currency when one is chosen), **Active**, and **Ending soonest** with its countdown. Under them, where there is any rate boost, is **This week**: Monday to Sunday, each rate boost that touches the week as a band over the hours it runs (one row each, so overlapping boosts are both seen), a line at now, and a key with each boost's name and times; ‹ and › step a week back or on. Below are **Active**, **Upcoming** and **Ended**, each hidden when empty; with no bonuses at all the tab says they are added in a project's settings, and links to Work. A card has the campaign's name and kind, what it covers (the project, or "All Alignerr projects"), its terms in words ("$150/h instead of the rate", "+$30/h on top", "+$50 per accepted task", "+$10 per hour of the task once handed in"), its end in your time with the time left, what it has brought in ("+$96.00 so far · 3h 12m"), a quiet "1 day and 1 task left out" where anything is, and **Manage**. A project's own task bonuses are listed too, marked "Project bonus"; their terms are changed in the project's settings.

**Manage** opens on the card. A rate boost has **Edit** (name, amount, end), **End now** and **Delete** (with Undo), then one row per **Day** of its window, per **Task** worked in it and, for a company's, per **Project**, each with a checkbox, its time and its bonus. Untick a day (a day off, say), a task or a project and it reads "left out" at $0.00: the hours and their normal pay stay, only the bonus is taken off, and new tasks count unless unticked. A task bonus lists the tasks it paid, each with what it paid; unticking one takes its line away and ticking it again pays it back. **Insights** has one line under its headline, "From bonuses this week: $486.00 · 12% of earnings · View bonuses", for the period on show; it is left out when campaigns brought in nothing. Under it, **Bonuses by week** draws the last eight weeks (Monday to Sunday) as bars, rate boosts, task bonuses and targets stacked, the total over each and the amounts on hover, in the display currency (or the one currency the bonuses were in; none where they are in several that cannot be converted).

On **Now**, each target running is listed under **Targets** as a small ring with its name, "4h 10m of 40h" and its pace ("11h behind pace"), with **View bonuses**; the section is not there when no target runs.

### Target bonuses

A project's **Settings → Bonuses → Add a bonus** also offers a **Target bonus**: one sum once a target is reached over a stretch of days. The target is a number of **Hours worked**, **Tasks accepted** or **Tasks handed in**, over **This week** (Monday to Sunday), **This month** or **Days I choose**, for this project or all of its company's projects. It is saved the moment you press **Add campaign**.

What counts follows the rest of the app: no idle time, no unpaid work or tasks, and a handed-in task counts when it was handed in. A task later rejected does not count, so a target it had reached is taken back, unless **Count rejected tasks too** is ticked (offered for a target of tasks handed in, in the form and in Edit), for platforms that count every hand-in. Its bonus is one line, written the moment the target is reached (an hours target to the minute it crossed), so it lands on that day's payday, and taken back if the target stops being reached, such as a task rejected after all or a sitting deleted. A company's target is booked to the project it was made in. Each device writes the same line, so syncing keeps one.

In the Bonuses tab a target shows a ring filling up, with a coral tick where a steady pace (the goal spread evenly over its days) would have it by now, beside "8h of 40h" or "7 of 10 tasks accepted" and "2h ahead of pace", "1h 10m behind pace", "on pace" or "not started yet"; once reached, the ring turns gold and says "Reached Wed 16 Dec". **Manage** lists the days and tasks that counted, each with a tick box to leave it out, and a company's projects; **Edit** changes every term.

### Campaign reminders

Meter says, once, when a rate boost starts within the hour ("Weekend boost starts in 45 min, at 18:00. $120/h until Sun 23:59."), when one has an hour or less left ("December rate boost ends in 40 min, at 01:59. $150/h until then."), also when it is opened in that hour, and when a target is reached while it is open. Each shows in the app, and as a system notification from the device running the timer, or from every open device when no timer is running. Each device remembers what it has said, so a reload does not repeat it. A browser asks for permission the first time a campaign is added.

## Motion

Every style moves, in its own way, only when something happens: a screen fades in, cards and panels rise in one after another, what opens (Manage, a section, a menu, the Switch list, What's new, a form) unfolds, the toast slides up, buttons press in, the chosen pill pops into place, a timer that starts drops in, a switched task slides across, progress bars fill from empty, and a goal or target met glows once. The running clock and its money never animate. Under the mouse, a project card lifts a little.

- **Pocket** is soft and springy, with a little overshoot. Its running timer card breathes slowly, and its side menu slides out.
- **Classic** is calm: short fades and rises, no bounce.
- **Console** moves in quick terminal steps, lines arrive one after another, and the path in its bar is typed.
- **Almanac** is paper and ink: a slow, gentle rise, the headline set in, and the tab's underline drawn across.

Switching theme or style cross-fades the page where the browser can.

**Settings › Appearance › Motion** is kept on each device: **Full** (each style's own movement), **Subtle** (gentle fades only: nothing travels, bounces or breathes) or **Off**. If the system is set to reduce motion, nothing moves whatever it says. Nothing waits for an animation: every click acts at once.

## Switching tasks

A running or paused meter has a **Switch to** row: up to four tasks, the one you just left first, then **Other…**, which opens the task picker (and can make a new task on the way). It sits on the project page and on the big timer card on Today in the Pocket and Console styles; on the strip above every other screen it is a small **Switch** button with a menu of the same choices. A switch ends the sitting on the task you leave and starts a new one on the task you go to at the same instant, so not a second is lost or counted twice; idle time stays idle, and the new sitting is this device's even when the meter was started on another. Inside the first minute it re-files the sitting instead, so choosing the task right after starting leaves no 40-second scrap on the wrong one; where tasks run side by side, a task that already has a meter is brought to the front instead of getting a second. A task already handed in is never offered. A notice for ten seconds says what happened with **Undo**, which puts the sitting back as it was unless things have moved on since.

**One session across switches.** The sittings a meter moves between are one **work session**: the clock on the timer, the session's money, the *This session* goal and "started at" all carry on across a switch instead of starting again. Idle time keeps the session going without counting towards it. The session ends when you **Stop and save**, which stops every task in it (where tasks run side by side, the strip above each screen still stops only its own), or after a break: a pause, or idle time, longer than **Settings → Defaults → A session ends after a break of** (an hour unless changed; it syncs). The figures then count from after the break. Each sitting is still its own record under its own task, so per-task totals, limits and minimums are unchanged, and sittings from before this are each a session of their own.

**Alt+1** to **Alt+4** do the same from the keyboard, anywhere in the app but not while typing in a box: they switch the main meter, the one the Today card shows, so Alt+1 is always back to the task just left. The keys are shown on the buttons. The chip under the figure, **Wrong task? Move this sitting**, is the other thing: it re-files the whole sitting under another task, and keeps working as it did.

---

## Getting paid

A payday belongs to the client, not to one project, so it is set in the **Payday** part of any of its projects' settings, or in **Settings → Companies & paydays**, which lists every client with its schedule in words, its project count and its next payday, and edits one in place with an Undo. Either way it is shared by every project under that company: weekly — *work in before Monday is paid the following Wednesday* — or monthly — *before the 1st, paid on the 15th* — or none. A period shuts at a minute on the client's own clock (*Sunday 19:00, America/New_York*), and Settings says what that is on yours. The offset is read off the zone at each instant, so a daylight-saving change on either side moves the boundary with it. A zone this browser does not know is kept as saved, with a note that paydays are worked out on this device's clock until it is. Changing a schedule moves only the paydays still to come: those already passed keep their dates, and whatever you said about them.

Renaming a project's company takes the payday with it. Naming a company that already has a schedule brings that schedule in, since joining a client means joining its paydays; if you have changed the payday boxes and the company named has a different one, Settings says so before saving, because saving would change it for every project under that company.

**Upcoming payments**, at the top of the **Payments** tab, says what lands on which day:

```
UPCOMING PAYMENTS                                $640.00 confirmed
Wed, October 7                                           $640.00
Northwind · 3 tasks
Not before Wed, October 14                               $600.00
Northwind · 2 waiting on a review
```

- Where a project pays **as worked**, a task is paid in the run for the period it was **handed in**, its hours and its reward together. There is no answer to wait for: it is listed with its date as soon as it goes in, and a rejection later takes it off.
- Where a project pays **once accepted**, the **answer** decides instead. A run covers the tasks accepted during a period, so a task handed in on Sunday and accepted on Wednesday missed the period that shut on Monday and rides the next one. Work nobody has answered yet has no payday, only the earliest it could arrive — *Not before* — and is not totalled.
- A reward shared across several tasks is one payment, paid with the last of them to get there: accepted where the project pays once accepted, handed in where it pays as worked. Until then it waits like unreviewed work.
- One client is one row per day and currency however its name was typed. Every row opens to list what makes it up, and a task's money is a line for each kind of it: its hours, what it was paid per accepted item, its bonuses and its adjustments. Rejected work appears nowhere. A negative adjustment is not taken off the day, since only money coming in is forecast.
- A bonus, adjustment or per-item payment tied to no task is a line of its own, dated by the day it was added: it rides the next payday after that. Where the client has a schedule, the form for adding earnings asks **When is it paid?** — the next payday, already paid, or one of the six after it. A payday picked is a real date, never "the next run", and leaving the default keeps the date following the schedule. A task's own money, or a shared reward, can be moved to a payday or marked paid the same way. Where the client has no schedule nothing is forecast and the money counts in your earnings at once.
- A payday is a date on the client's calendar all the way to the screen, so a client east of you is never shown a day early.

A payday that has passed stays listed, first, as **overdue**, with its own total in the heading, until you say what happened. A notice on every tab asks about the oldest: **Paid in full** with the amount that came, **Not yet / partly** with what has come and the day the rest is expected, or **Cancelled**. The amount is prefilled and can be changed: $101 against an expected $100 is saved as it was, and the dollar goes into your earnings as an adjustment. Cancelling takes the money off your earnings and leaves the hours. A payment still to come can be marked **Already paid**, with an amount, or given **Change date**, from its row. Each has an Undo. **Later** puts the notice off until tomorrow.

A client can pay part of a payday and hold the rest back, so every opened row, overdue, still to come or waiting on a review, has a box on each line. Tick some and choose **Mark paid**, which takes just those lines off, or **Move…** and a day, which puts them on that day's payment beside whatever else the client pays then. A task's hours, its per-item pay, a bonus and a shared reward are each a line of their own to tick. Both have an Undo. A line marked paid came as listed; where the amount differed, answer the row as a whole instead. A row already partly received has no boxes, because its figure is what was left of the expected amount, not the sum of its lines. Lines cannot be moved onto a day whose payment was already answered. The first time there are any past paydays, Meter asks once whether to mark them all as received, since a ledger with years of them would open on a wall of overdue.

The forecast is not stored. A forecast written down would be wrong the moment a schedule changed, and wrong silently. What you said about a payment is, because it is not something the ledger could work out.

What has been paid, and when, is the history below it, described under **Payments**. A line marked paid now remembers the day it was paid on; one marked before that was kept, or added as "already paid", is dated by the payday rules instead.

`docs/payments-seed.json` is a fictional ledger that shows all of it: paydays, bonuses of each kind, a shared reward, two currencies, overdue and answered payments. Restoring it from **Settings → Sync & backup → Restore** replaces your ledger, so try it on a spare profile or back up first.

---

---

## Payments

The **Payments** tab, third after Overview, is about money: what is coming, and what has come. At the top is **Upcoming payments**, the panel described under *Getting paid* above, moved here from the Overview with every way of answering it as it was. Below it is the **History**.

The history lists every payday that has passed or been answered, newest first, and is worked out from the ledger like the forecast: nothing is stored beyond what you said about each payment. A payday is one client, one day and one currency, and it is in one of five states:

- **Paid**, in full as said, with what came against what was expected: *$1.00 more*, *$2.00 less*, or *as expected*.
- **Partly paid**: some came and the rest is still expected, so it has no difference yet.
- **Cancelled**: the money is not coming, and whatever came regardless is shown.
- **Not answered**: its day has passed on the client's clock and nobody has said what came. This is the overdue of Upcoming payments, listed on the day it was due, or on the day it was moved to.
- **Paid line by line**: every line was ticked off one at a time, so there is no payment left to answer, only the lines.

Opening a row lists the lines it is made of. A payment answered "already paid" a week early is in the history on the day it was answered; one moved to a day still ahead is not here yet, because it is still coming. A client with no payday schedule has no paydays, so its money is not in the history at all.

Two views, over the same span:

- **By payday** lists the dates, each with the paydays of that day and a subtotal for each currency, and a subtotal for each month.
- **By company** is a statement for one company at a time, chosen from the ones that have anything in the span: per currency, what was **Received**, **Expected**, **Still owed**, **Cancelled** and the **Difference**, then its paydays and their lines.
- **Companies** shows every company side by side: the total of all of them for the span, then a card for each with what it is expected to pay, a bar of what was received and what is still owed, and how its answered paydays compared with what was expected (*Paid $60.00 less than expected across 3 paydays*). Opening a card lists its projects with each one's share, a link to its statement, and its checks.

An opened payday whose lines come from two or more projects groups them under each project with a subtotal.

### Checking what a company paid

**Check a figure** on a company card compares a figure with what Meter expects for the paydays picked (several, when one transfer covered them).

- **Money that arrived** answers those paydays as it saves, so the payday is not asked about again. The money is shared out oldest payday first, and the last takes any extra. When less came, you say what the rest is: **Still owed**, expected on the company's first payday after the ones checked, or **Final**, which books the difference as an adjustment (a payday nothing came for is cancelled).
- **Their total** records what the company showed before paying, and changes nothing else.

**The day money came.** Answering a payday, or checking money that arrived, asks *Received on* (*Arrived on* in a check): the payday when it has passed, today when paid ahead of it, and any day up to today. The history files the money under that day, with *for the … payday* when it is not the payday itself. A payment paid in two goes shows a *Part received* row on the day the first part came and the rest on the day it is expected, or came; a difference is dated by the day the last of the money came. Partly paid answers given before the day was asked are dated by the day they were answered.

**Changing an answer.** Open an answered payday in the history (paid, cancelled, partly paid, or a part received) and press **Change**: the same form, filled with all that came and the day it came. Saving replaces the answer and its difference, with Undo. The amount is the whole of what came, not more on top. *Not yet / partly* turns a closed payday back into one still owed. A payment paid in two goes keeps its separate days only if the total and the last day stay as they were; otherwise it becomes one amount on the day picked.

While you type, it says whether the figures match or how far off they are, shows Meter's figure by project and, when they differ, what could explain it: work still in review, rejected tasks, time over a task's limit, sittings within two hours of a pay-period cutoff. Every check is kept, with its note, in the company's history alongside the paydays answered without one, and the card's corner shows the latest result (*Matched*, *$45.00 short*, *Never checked*). Checks sync like everything else; deleting one does not undo the payday answers it made.

**The period** is *This month*, *Last month*, *This year*, *Last year*, *All* or *Custom*, with two days. The history opens on *This year*, and what you pick, custom days included, is remembered on this device and not synced. Both views follow it, and so do the totals and the printout. A span is a pair of whole days, on each client's own calendar, so a payday is never pushed a day either side of an edge by a time zone.

**Money is never added across currencies.** Every total is one per currency. With live rates on, a total in the display currency is shown beside them, marked *≈* with the date of the rates, as everywhere else; it is only ever a figure for reading, and the CSV never contains it.

**Print** (called *Print statement* in By company) opens the browser's print dialog, and *Save as PDF* there makes a file. Everything on the page that is not the statement is hidden, and the statement is plain black on white: the span in words, the totals per currency, and each payday with its lines. **Export CSV** gives one row per line of each payday, lines paid one at a time included, for an accountant or a tax return: date, company, currency, status, then the payday's expected, received and difference on its first row only (repeated down every line they would be summed several times by anyone who adds a column), then the line's kind, label, project and amount, whether it was paid line by line, and when. Amounts are plain decimals in their own currency, never converted. **Dated by** says where a paid line's day came from: *recorded* if it was marked paid with a day, *schedule* if it was worked out from the client's payday rules because none was kept. Like the other CSV it starts with a byte-order mark and cannot be run as a formula by a spreadsheet.

---

---

## Objectives

What you mean to get done, beside what it actually took.

Each project carries a list — **Objectives** on a work project, **To-do** off the clock. An item can be linked to a task, and then the row reports **est 2h · spent 3h 10m · 150% of estimate**. That pairing is the reason this lives in a timer rather than a to-do app: a checklist can tell you something is finished, and only this can tell you it took half again as long as you thought.

**edit** on an objective changes its text, its estimate and what it tracks under. Linking is editable rather than fixed at creation because the usual order is backwards: you write the objective first and only create the task once you actually start timing it. Link it later and the row immediately reports the hours already on that task.

Objectives are their own records rather than a flag on a task, because the two answer different questions. A task is "which bucket does this time go in" and only exists once there is time to file; an objective is "I intend to do this", which is true before a second has been tracked and sometimes forever ("email the client back"). Deleting a task unfiles its objectives rather than destroying them — the intent outlives the bucket, exactly as a session's hours do.

Star a few as **today** and they gather at the top of the Overview, work and life alike. Today is stored as a local calendar day, not a boolean: a flag would still be set tomorrow morning and would need a nightly job to clear it, which is the same accumulate-versus-derive mistake the timer itself avoids. Ticking an item drops it off today's list, because what is left is the point.

---

---

## Adding time you didn’t track

**add time** beside the ledger records a block the meter never watched — for the hours you worked and forgot to start it. It previews the duration and the money before committing, takes the rate the project charges now (there is no record of what it charged then; a task rate can still correct it), and leaves a running meter alone: logging Tuesday afternoon is no reason to stop the clock ticking today.

Entries made this way are marked **Added** in the ledger. A block you typed in is different evidence from one the clock measured, and the app rests on being able to tell.

It also checks the window against every other record, on every project. Starting a session closes any other open one precisely because you cannot be in two places at once — but a block entered after the fact can break that rule in a way the timer never could, and two records over the same hour count it twice in both the hours and the money. An overlap is named, listed, and needs an explicit *add it anyway* rather than being silently accepted or flatly refused. Correcting a session's times is the other way to type a window in, so it makes the same check, leaving the session itself out, and asks *save it anyway*.

Only tasks that still take time are offered: a task already handed in takes no more hours. If the one picked is handed in while the form is open, the form says so and keeps what was typed, rather than reporting *Time added.* over an hour that went nowhere.

---

---

## Off the clock

Not everything worth timing is work. Sleep, play, time away from the desk — you may want the history without any of it touching what you earned.

Open a project's **Settings** and set it to **Off the clock**. Its hours stay recorded exactly as before; what changes is how they are counted. Off-clock time never enters earnings, billed hours, billable share, active days, or the project breakdown, and it gets its own panel on the Overview reporting the same period. The project keeps its own meter, ledger and tasks, but shows elapsed time where a work project shows money.

An off-clock project also reads differently. "Ledger", "task" and "Stop and save" are accounting words; applied to sleep or an evening of play they invite you to read the panel as money, which is the one thing it isn't. So tasks become **activities**, the ledger becomes **history**, sessions become **entries**, and the meter says **Start tracking**. The billing-only controls go with them: there is no billed-against-idle split to choose, no minute rail counting out an hour you are going to charge for, and no money goal that could never move. Only the labels change — the records, the timer and every figure underneath are identical, which is why it's a lookup in the UI layer (`src/ui/words.js`) and not a second path through the domain.

The flag is absent on every project written before it existed, and absent reads as work — so nothing already recorded moves, and no migration is needed.

This replaces the workaround of giving a project a rate like `0.00001`. That hides the money and nothing else: the hours still land in billed time, in the billable share and in the breakdown, so a night's sleep still reads as a productive night. Setting the rate near zero was always treating the symptom.

---

---

## Reporting time per task

The **By task** panel on a project lists every task with hours and earnings, with idle time on its own line. It reads by amount, by the day the work went in, by hours taken or by hours lost, either way round, and a row with no date stays at the bottom whichever way it points. Clicking a row filters the ledger to that task so you can check what's actually in it.

To correct filing: open the ledger, tick the sessions, then **Assign to task**. One session or twenty, onto an existing task or a new one. The running session's task can be changed from the chip on the meter face.

**edit** on a ledger row corrects a finished session's start and end — for the times you leave the meter running. It previews the resulting duration and earnings before you commit, keeps what the meter originally recorded, and marks the row "Edited". An end at or before the start is pointed out rather than quietly swapped into an hour nobody worked. Undo is available immediately, and "Undo correction" restores the recorded times at any point later.

**edit** on a task row renames it, sets its rate or its price per accepted item, corrects the times it went in and was answered, or deletes it. Setting a rate reprices every session under that task, finished ones included — for when the rate you're actually paid is settled after the work is done. Leave it empty to value each session at the rate it recorded. A rate or a price is read the way it is written, decimal comma included (`12,5` is 12.5); anything else — a figure below zero, a stray letter, `1,250`, which could be either — is named under the box and nothing is saved until it is put right, because read as "nothing" it would quietly clear what the task had. A name another task already has is refused the same way: a name is how a typed task is found. Deleting warns how many sessions will move to "No task" and can be undone.

Every editor starts from the thing it was opened on. Opening one task's editor and then another's, or switching project with a form open, gives the new one its own values rather than carrying the last one's over.

---

---

## Settings

The **Settings** tab, after Life, gathers what is set once and rarely touched. It is not a project's settings, which stay in the project.

- **Appearance** is the theme: light, dark, or follow the system. It is per device, because what suits a phone at night and a desktop at noon differ, and it is not in the ledger.
- **Defaults** are choices that sync, so every device agrees. There are seven: what the Overview opens on, either the last period used on that device or a fixed one, and the order each list opens in: Work projects, Life projects, Overview By project, Overview By company, a project's earnings and a project's sessions. Each is named for its list in Settings. They are stored as preferences in the ledger, one record per choice, and a default stores which order, not which way round: a pick on the list itself lasts only until you leave it.
- **Currency** is live exchange rates. A switch turns them on (off by default), with the date of the rates in use, a *Refresh now* button and the last error; offline, the saved rates are used and their age is said. The **favourites** are the currencies the ▾ offers: add (only current ISO currencies in the feed are offered, from a built-in list until rates arrive; choosing one adds it), remove, reorder, with at least one always kept. *Show totals in* picks the display currency, a favourite or *As earned*. The switch, the favourites and the display currency sync; the rates themselves are per device. A line says which host is asked and that nothing from the ledger is sent, and credits the feed.
- **Companies & paydays** is every client in one list, one row each, however its name was typed: the schedule in words or *No schedule*, how many projects use it, and the next payday. **Edit** opens the same schedule boxes the project uses, one client at a time, and says before Save that the schedule is shared by every project of that client. Saving has an Undo that writes the old schedule back as a new edit.
- **Sync & backup** is what is described next: backup and restore, and **Meter Sync**, which has a section of its own below.

---

## Keeping the ledger

The ledger lives in this browser's storage, which a cleared cache takes with it, so the app says when it has been a while since the last backup and how many records exist only here.

These are in **Settings → Sync & backup**, with **Meter Sync** above them: syncing is what keeps a second copy somewhere that is not this browser, but it is not a backup, and a backup file is the one thing that survives the account being deleted too.

- **Export a backup** writes the whole ledger as plain JSON. **Restore** reads one back — after showing the ledger here beside the one in the file, in projects, sessions and payments and the dates they span, and saying that it replaces rather than merges. The Undo after it stays.
- **Export CSV** writes every line item for a spreadsheet. It starts with a byte-order mark, so Excel reads names in Arabic or with emoji as they were typed, and a text cell that starts with `=`, `+`, `-` or `@` is written so Excel shows it rather than runs it as a formula. Time off the clock keeps its hours and carries no money, and says what it is.
- Stored data that cannot be read is **kept, not saved over**. It is copied to a key of its own before anything is written, and a banner offers it as a download, or a backup to restore. If no copy can be made, nothing is saved until the original has been downloaded.
- Settings typed and not saved are kept while the panel is closed or the project is left, and the closed panel says **Unsaved**. Closing the window asks first, in the desktop app as in a browser.

---

---

## Meter Sync

Meter Sync keeps your phone and your desktop on the same ledger. The ledger is **encrypted on your device before it is sent**, to a relay that is a small program on a free Cloudflare account, and the relay only ever holds what it cannot read. It replaced syncing through Google Drive, which Meter no longer has (since 1.10.0). It is in **Settings → Sync & backup**, and in the footer a small light says how it is doing. It is invite-only: the built-in relay is run as *Meter Sync*, and an account needs an invite code (one account each, single use, expiring), which is a link or a code that starts with `MTR-`.

**Setting up.** With nothing set up the panel opens on how your data is handled, then the choices: **Create an account**, **Join from another device**, **Restore with a recovery code**, and, folded away, **Use my own relay**, which takes the address of a relay somebody has deployed (see *Operating your own relay* in the README) and checks that it answers like one. A page that is not secure (plain `http` on a real address) says that it cannot encrypt and offers nothing.

- **Create an account** asks for the invite and a name for this device. An invite link opens this screen with the code filled in; a link written for another relay says so instead of quietly sending your data there.
- Then comes the **recovery code**: the key to the account and which account it is, as thirteen groups of eight characters (after the relay's address, for a relay other than the built-in one), with a Copy button. It has to be ticked *I have saved it* before the screen moves on, and a device that was closed halfway shows it again until it is. It can be shown again later from the account screen, after a warning to check nobody is looking.
- **Join from another device** is for the second device. On the first, **Add a device** shows a QR code and the same thing as text, good for ten minutes. On the new device, scan the QR with the camera app, or open Meter and paste or type the code (a link opened on the new device fills it in). Both screens then show **six digits**; if they match, **Approve** on the first, or **Deny** if you were not adding anything. The new device then downloads the ledger and keeps whatever it already had: records on both are merged, newest edit wins, as always.
- **Restore with a recovery code** gets the account back on a device with nothing else: after losing every device, or simply on a new one. Paste or type the code and name the device; the ledger then downloads, merged with anything already there. A code from before 1.11 (eight groups) holds the key but not which account it opens, so it cannot restore by itself: an account made before then asks, once, on each device, for the new code to be saved instead. A code saved before a device was removed no longer works either, and says so.

**The account screen** has the sync state in words (up to date and when, syncing, paused, over its allowance for today and when it resets, a connection that is down and when it will try again), **Sync now**, **Add a device**, this device's name (editable), the list of devices with when each was last seen and **Remove** beside the others, **Show recovery code**, **Leave on this device** and **Delete account**. Leaving stops this device syncing and forgets the account, and leaves the ledger and the other devices alone. Deleting asks you to type a word, and erases the account and everything stored for it on the relay, for every device; the ledgers on the devices are untouched. A device that finds its account gone, or itself removed, says so and stops.

**Removing a device** asks first, then gives the account a **new key**: the removed device stops syncing at once and can read nothing written afterwards (the ledger already on it stays there). This device's ledger becomes the account's starting point under the new key, and every other device fetches the new key left for it by itself and carries on; each sends its ledger once more, so nothing written in that moment is lost. The account gets a **new recovery code**, shown at once on the device that removed one, and the others say the old code no longer restores the account until the new one is saved.

**How it behaves.** Whatever you do is saved on the device first and sent afterwards; nothing ever waits on the network. While Meter is on screen it keeps a live connection, so an edit on one device shows on the other within moments: a meter stopped on the phone stops on the laptop. A meter running on another device shows as *Running on <name>, seen 12 s ago* on the account screen; that is a message passed along and forgotten, and is never in your ledger or a backup. With no live connection Meter syncs when it opens, after your edits, and every couple of minutes while a meter runs. Two devices that edit the same record in the same moment keep the later edit, and two meters that ran over the same hour are reported. A merged ledger also keeps lists of records that only a newer version of Meter knows.

**What the relay can see, in plain words.** That an account exists, roughly how big it is (in size steps), how many devices it has, when each syncs, and from which network address, since Cloudflare sees that for any site. It cannot read a project, a client, an amount, a rate, a note or a device name, and it never has the key. It cannot forge or alter a record without it being noticed, because every message is sealed to its purpose and place. It can refuse to serve you, delete the account, or hold back or delay your newest edits, or hand a device an older copy of the ledger, without the device being able to tell; the devices keep the real ledger, so nothing is lost. The recovery code and your devices are the only ways to your data: if you lose **every** device and the recovery code, nobody can get it back, the relay's owner included.

**Limits.** An account is allowed 50 MB stored, 2,000 writes a day and 6 devices; a relay holds 25 accounts by default. Over a limit nothing is lost: everything stays pending and Meter says when it resets. The owner of a relay can change the caps.

**Updating.** Everyone on the account should run the same version of Meter. A device that meets a change written by a newer version stops and says *update Meter to keep syncing*, rather than guess.

**Google Drive** sync was removed in 1.10.0. A device still set up for it keeps its ledger exactly as it was, and drops the stored client id; set up Meter Sync (or move a backup file) to share it again. Nothing in your Drive is deleted: the copy Meter kept there is in Drive's hidden app data, which Google Drive's settings can delete (Manage apps, then the app's Options).

