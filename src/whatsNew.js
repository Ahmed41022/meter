/**
 * What each release brought, in the words its message uses.
 *
 * Newest first, and only what somebody using the app would notice: the whole
 * list is the changelog's. `at` is the day of the release, and it decides who
 * is told: somebody whose ledger began after it never saw the app without it,
 * so for them it is not new. A release with nothing to tell has no entry, and
 * then there is no message.
 */
export const RELEASES = [
  {
    version: "1.24.0",
    at: "2026-12-19",
    news: [
      ["Change a payday", "Open an answered payday in Payments history and press Change to fix how much came, the day it came, or that it is not all paid after all. Undo puts it back."],
    ],
  },
  {
    version: "1.23.0",
    at: "2026-12-18",
    news: [
      ["Companies", "Payments history has a Companies view: every company's total over the period, its projects, and whether its paydays came as expected."],
      ["Check a figure", "Type what a company paid or showed, and Meter compares it with what it expected, says what could explain a gap, and keeps the checks as a history."],
      ["The day it came", "Money is filed under the day it arrived, which you can change when you answer a payday. A payment paid in two goes shows each part on its own day."],
      ["Paydays by project", "An opened payday in the history groups its lines by project."],
    ],
  },
  {
    version: "1.22.0",
    at: "2026-12-16",
    news: [
      ["Targets on Now", "Each target that is running shows on Now as a small ring, with how far you have got and whether you are ahead of pace."],
      ["Bonuses by week", "Insights draws the last eight weeks of bonus money, with rate boosts, task bonuses and targets stacked."],
      ["A boost about to start", "Meter tells you an hour before a rate boost starts, so you can plan your work into it."],
      ["Easier to read", "Pocket's Stop button and late amounts use a deeper coral."],
    ],
  },
  {
    version: "1.21.0",
    at: "2026-12-16",
    news: [
      ["Bonuses", "The Campaigns tab is now Bonuses, with a coins icon. A gold dot on it says a rate boost is running, from any screen."],
      ["A boost on your timer", "While a boost counts, the timer card gets a gold edge, shows what the boost has added, and a bar runs down to its end, coral in the last hour."],
      ["Your week and your targets", "Bonuses shows the week with each boost's hours, and each target as a ring that says whether you are ahead of pace or behind."],
      ["A smoother side menu", "Pocket's side menu opens by growing wider with its icons in place, and the strip above it matches its colour."],
    ],
  },
  {
    version: "1.20.0",
    at: "2026-12-16",
    news: [
      ["Motion", "Every style now moves in its own way: screens fade in, cards rise, menus unfold, and Pocket's running timer breathes. Choose Full, Subtle or Off in Settings › Appearance."],
      ["Rejected tasks and targets", "A target that counts tasks handed in leaves rejected ones out, unless you tick Count rejected tasks too."],
      ["Readable tags", "Paused and Done read clearly on Pocket's purple timer card in light themes."],
    ],
  },
  {
    version: "1.19.0",
    at: "2026-12-16",
    news: [
      ["Target bonuses", "Add a target in a project's settings: hours worked or tasks accepted or handed in, over a week, a month or days you choose. Its bonus is paid on the day you reach it, and the Campaigns tab shows your progress."],
      ["Reminders", "Meter tells you when a rate boost has an hour left, and when you reach a target."],
      ["Change a campaign later", "Edit every term of a campaign after making it, and type its times on Pacific, Eastern or other time zones."],
    ],
  },
  {
    version: "1.18.0",
    at: "2026-12-16",
    news: [
      ["Rate boosts", "In a project's settings, add a rate boost: a higher or extra hourly rate between two dates, in your time or UTC. Every figure pays it, and the timer shows it while it counts."],
      ["Bonuses for a whole company", "A rate boost or a task bonus can apply to one project or to every project of its company."],
      ["The Campaigns tab", "See every campaign, what it has brought in and how long it has left. Manage leaves a day, a task or a project out of a bonus without touching its hours."],
    ],
  },
  {
    version: "1.17.4",
    at: "2026-12-16",
    news: [
      ["Your icon in the taskbar menu", "The entries in the taskbar menu show the app icon you picked, like the button itself."],
    ],
  },
  {
    version: "1.17.3",
    at: "2026-12-16",
    news: [
      ["The taskbar menu shows", "Right-click Meter's pinned taskbar button for Switch to, Pause, Resume, Stop and Start: the menu now shows there."],
    ],
  },
  {
    version: "1.17.2",
    at: "2026-12-15",
    news: [
      ["A sharper taskbar icon", "The Windows app gives the taskbar a picture of your icon made for each size, so it is as crisp as the icons beside it."],
    ],
  },
  {
    version: "1.17.1",
    at: "2026-12-15",
    news: [
      ["One session across switches", "Switching tasks no longer starts the session again: its clock, money and goal carry on until you stop, or until a break longer than the one set in Settings › Defaults (an hour to begin with)."],
      ["Pause, resume and start from the taskbar", "In the Windows app, right-click Meter's taskbar button to pause or resume the timer, or, with nothing running, start one of the tasks you worked on last."],
      ["Expand", "Pocket's side menu button is now Expand, and with a mouse the menu also opens while the pointer rests on it."],
    ],
  },
  {
    version: "1.17.0",
    at: "2026-12-15",
    news: [
      ["Switch tasks in one tap", "The running timer has Switch to buttons on Now and on the project page, and a Switch menu in the bar. The task you just left is always first, and Undo puts a switch back."],
      ["Alt+1 to Alt+4", "Switch to the first four tasks from the keyboard; Alt+1 goes back to the task you just left."],
      ["Switch from the taskbar", "In the Windows app, right-click Meter's taskbar button to switch the running timer to another task or stop it."],
    ],
  },
  {
    version: "1.16.3",
    at: "2026-12-14",
    news: [
      ["Recent and Hide done in more lists", "The list of totals per task sorts by Recent and hides done tasks; the earnings list groups lines by Recent tasks and hides lines on done tasks."],
      ["Say what money was for", "Click a line's kind in the earnings list (Per accepted item, Bonus, Adjustment) to change it, so a bonus saved as an item can be hidden with the bonuses."],
      ["Taskbar icon and scrollbar", "A new app icon shows on a pinned taskbar button straight away, and the scrollbar takes the theme's colours."],
    ],
  },
  {
    version: "1.16.2",
    at: "2026-12-14",
    news: [
      ["A newer desktop app", "The Windows app runs on a current Electron with its security fixes, and no longer closes on start because of another program's shortcut."],
    ],
  },
  {
    version: "1.16.1",
    at: "2026-12-14",
    news: [
      ["Your icon on the taskbar", "On Windows the icon you pick now shows on a pinned taskbar button too, and on Meter's shortcuts."],
    ],
  },
  {
    version: "1.16.0",
    at: "2026-12-14",
    news: [
      ["Pick an app icon", "Settings › Appearance has eight icons to choose from, or Match style. The window, the taskbar and the browser tab follow your pick."],
      ["Pocket's side menu", "The menu is a rail with names under the icons. Show names opens it in full; Console's page now sits in the middle."],
      ["Sessions by recent task", "Sort sessions by Recent tasks, hide sessions of done tasks, and hide bonuses in the earnings list."],
    ],
  },
  {
    version: "1.15.0",
    at: "2026-12-13",
    news: [
      ["Start from the project list", "Every project card has a Start button, so the meter runs without opening the project. It says Stop while running, and Switch where starting would stop another meter."],
      ["More on each card", "What a project earned sits beside what it is still owed and its next payday, with its tasks counted by stage and when it was last worked, plus a bar for each of the last 14 days."],
    ],
  },
  {
    version: "1.14.0",
    at: "2026-12-13",
    news: [
      ["Move tasks from the Tasks tab", "Each task shows its next step: Hand in, Accept or Reject, or Reopen. It asks when it happened first, already filled in with the usual time."],
      ["Many at once", "Tick tasks from any project and a bar does the same to all of them, with one time box and one Undo."],
    ],
  },
  {
    version: "1.13.0",
    at: "2026-12-12",
    news: [
      ["Unpaid work", "Tick Unpaid work in a task's editor for onboarding, a trial or a fix nobody pays for. It earns nothing, not its hours, a hand-in price, a reward or a campaign, and handed in it is done, never in review. The time still counts as work."],
      ["Unpaid time on a paid task", "Select sessions and press Unpaid time to mark just those sittings. Their hours earn nothing and are left out of an hourly reward or a campaign by the hour."],
      ["Not claimed, only where it means it", "A finished task paid by its own hours no longer says not claimed, and neither does an open one."],
    ],
  },
  {
    version: "1.12.0",
    at: "2026-12-12",
    news: [
      ["Handed in, or in review", "A task handed in on a project that pays for it then reads Handed in, and is done. In review is only work whose money still waits on somebody's decision."],
      ["Done, and paid", "The Tasks tab is Open, In review, Done and Rejected. A finished task says when it was handed in or accepted, and Paid once its payday is."],
      ["Pocket on a smaller window", "Between a phone and a full screen, Pocket's side bar keeps only its icons, and the big cards stack instead of squeezing."],
    ],
  },
  {
    version: "1.11.0",
    at: "2026-12-08",
    news: [
      ["A new recovery code", "Recovery codes now also say which account they open. Save the new one from Settings, Meter Sync: the code you saved before cannot restore the account on its own."],
      ["Restore from the code", "On a new device, or after losing every device, choose Restore with a recovery code in Meter Sync to get the account and your ledger back."],
      ["Remove a device", "Remove a lost or old device from the account. It stops syncing at once, your other devices take the account's new key by themselves, and you get a new recovery code."],
    ],
  },
  {
    version: "1.10.0",
    at: "2026-12-08",
    news: [
      ["Meter Sync only", "Google Drive sync is gone. Meter Sync, in Settings under Sync & backup, keeps your devices on one ledger, end-to-end encrypted. Nothing on this device changes."],
      ["A Tasks tab in every style", "Every task by where it stands: open, in review, accepted, rejected. A task opens its project."],
      ["What came for some lines", "Marking lines of a payment paid, type what actually came. A different amount goes into your earnings as an adjustment on that payday."],
      ["Not yet, nothing received", "Answering a payment Not yet with nothing received moves it to the new day, and its lines can still be marked one by one."],
      ["Console on a wide window", "Every Console screen uses the width: Pay side by side with its history, Track with a Recent column, two columns on Projects, Stats and Setup."],
    ],
  },
  {
    version: "1.9.0",
    at: "2026-12-07",
    news: [
      ["Styles to try", "Settings, under Appearance, has three new styles beside Classic: Pocket, bright and rounded with a tab bar; Console, dense, with a Tasks board and Ctrl K; and Almanac, a daily paper. Each lays out every screen its own way. The choice is kept on this device only."],
      ["A + on every screen", "In Pocket, the round + adds what the screen is about: a to-do, a project, time on a project. Where a screen has nothing of its own, it offers a short list."],
    ],
  },
  {
    version: "1.8.0",
    at: "2026-12-06",
    news: [
      ["On completion", "A project can pay for every task handed in, accepted or rejected, beside what acceptance pays: $100 a task and $400 more once accepted. A rejection leaves the completion money. Hourly projects can have it too."],
      ["Bonuses", "Add bonus campaigns to a project from a list, or set up your own: per task or per hour, on acceptance or on completion, up to three paydays later. Several can run at once, and one set up late can be given to the tasks it missed."],
      ["Help behind a ?", "Settings explain each box behind a ? beside its label, so the boxes are easier to see."],
    ],
  },
  {
    version: "1.7.0",
    at: "2026-12-05",
    news: [
      ["Hours on the clock", "Parallel tasks count the hours they shared once, so ten tasks over an eight-hour day are eight hours. Each task is still paid for all of its time."],
      ["Payments by day", "Payments moved onto the same day are one row, and say where they came from. Several clients paid on one day sit under that day with its total."],
      ["Part paid early", "Marking an upcoming payment already paid, choose Part of it: what came now, and the rest stays on its day."],
      ["Bonus on acceptance", "Accepted + bonus adds a bonus to each task on top of its price, on the payday you pick."],
    ],
  },
  {
    version: "1.6.0",
    at: "2026-11-25",
    news: [
      ["Hours left in the day", "Goals say what is left to do against what is left of today, and when you would meet one with the meter going. A weekly or monthly goal has a share of today, and what today can no longer hold moves to the days after."],
      ["When your day ends", "Set it in Settings, under Defaults. Past midnight is fine: goals then count late work toward the day before."],
      ["Time getting short", "You are told once when the time left for a goal is nearly all needed."],
      ["Stopped projects", "Goals leave out projects that are paused or done."],
    ],
  },
  {
    version: "1.5.0",
    at: "2026-11-24",
    news: [
      ["Goals", "Set daily, weekly or monthly goals for all your work, a company or a project, in time or money. Each says its pace and how its last periods went. They are on Today."],
      ["Parallel tasks", "A project can let several of its tasks run at once, and beside other projects. Turn it on in the project's settings."],
      ["Life beside work", "Starting a life activity no longer stops the work meter."],
      ["Minimum time", "Give a task the least time it has to take and its clock counts down."],
      ["How it pays", "Move a project between by the hour and per task in its settings."],
      ["Faster payments", "The payment history opens many times faster on a long record."],
    ],
  },
];

const parts = (v) => String(v ?? "").split(".").map((n) => Number.parseInt(n, 10));
const isVersion = (v) => /^\d+\.\d+\.\d+$/.test(String(v ?? ""));

/** Whether `a` is a later version than `b`. */
export const isLater = (a, b) => {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};

/**
 * The releases to tell about, newest first: up to the running `version`, later
 * than the last one `seen`, and from after the ledger `began` (the earliest
 * moment on record, or null for an empty one). With nothing seen yet only the
 * running version's news is told, not the app's whole life.
 */
export const newsFor = ({ version, seen, began }, releases = RELEASES) => {
  if (!isVersion(version) || began === null) return [];
  const running = releases.filter((r) => !isLater(r.version, version));
  const unseen = isVersion(seen) ? running.filter((r) => isLater(r.version, seen)) : running.slice(0, 1);
  return unseen.filter((r) => began < Date.parse(`${r.at}T00:00:00Z`));
};
