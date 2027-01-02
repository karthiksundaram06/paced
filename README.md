# Paced: a to-do list that plans your deadlines

**On your iPhone:** build the *Paced Sync* shortcut below and add it to your Home Screen as **Paced**. That icon is how you open the app, and it syncs your calendar every time. (Without the calendar you can also just open <https://karthiksundaram06.github.io/paced/> in Safari.)

You add a task and say roughly how long it takes. Paced then tells you:

- **Time to complete**: your estimate minus what the timer has already tracked
- **When it'll be done**: work is slotted into your free time, around your calendar events
- **Deadlines**: a live countdown for every task and project deadline, whether you'll make it (*On track / Tight / At risk*), and the latest time you can start. If you didn't set a deadline, it suggests a realistic one.
- **Timer**: tap ▶ on any task; pausing keeps a Resume card on Today. Tracked time lowers what's left and moves the plan. Left running for over 3 h, it asks how much of that was work.
- **An honest plan**: once today's share of a task is done, it waits for tomorrow. A task that uses up its estimate keeps getting time and asks how much longer it needs. Paced plans at most 5 h a day with lunch free (Settings → When you work), and says early when a deadline needs more or you fall behind.
- **Your real pace**: after four finished, timed tasks, Paced knows how long things take you compared with your guess, and offers that for new tasks.
- **Add in one line**: tap + and type `ADM report Fri 17:00 3h`. Days, dates (15 jan, 15/1), times and lengths at the end of the line fill in the deadline and estimate. Or **paste a list**: every line becomes its own task.
- **Search** (the magnifier on Tasks): looks through names, projects, steps and notes, finished tasks too.
- **Not now** on the main card moves a task to later today or tomorrow. Put off twice, its card offers **Just 5 minutes**, and the next Not now suggests a tiny first step.
- **Steps and repeats**: break a task into steps (the next one shows on Today), or have it come back daily, on weekdays, weekly, every 2 weeks, monthly, or by a rule of your own (every Tuesday and Thursday, every 3 months, every year, 3 days after you finish it).
- **Deleted tasks** go to Tasks → Deleted for 30 days, so you can restore them.
- **Appearance**: 8 accent colours, 6 that tint the background too (Daylight follows the clock), and 4 fonts (Default, Notion/Inter, Serif, Mono).
- **Lock Screen countdown**: a live countdown to your next deadline as a Lock Screen or Home Screen widget, through the free Scriptable app (Settings → More → Lock Screen countdown → Copy widget script). It reads the deadlines in the "Paced" calendar.
- **Share → Add to Paced** (shortcut guide, Part 5): share a Brightspace page, an email or any web page and Paced opens a new task named after it (site names and course codes tidied away, course shortened, e.g. "SNACS · Assignment 2") with the deadline picker first.
- **Sync automatically**: once the iCloud Drive backup is set up, Paced saves your changes by itself about 20 seconds after you stop editing, so your iPhone, iPad and Mac stay in step without pulling to sync.
- **Countdown** (Settings → Appearance): the main countdown and the work timer tick in seconds or minutes, or speak in words ("Enough time", "Do this one first") without red or orange. Lists show days and hours.
- **Spread work out** (Settings → More → Work blocks, on by default): each task's work is split evenly over the days before its deadline, e.g. 3 h of exam prep due in 6 days becomes 30 min a day, never in blocks below your shortest block. Off: as early as possible.
- **iCloud Drive backup and sync** (shortcut guide, Part 4): every sync also saves your tasks, projects and settings to iCloud Drive (Shortcuts/paced-backup.txt), and every run of the shortcut brings that file back. Clearing Safari no longer loses anything, and your iPad picks up your iPhone's tasks the next time you open Paced from its icon. Each device merges per task (newest change wins; tasks deleted for good stay deleted). If Paced is ever empty while your Paced calendar still has deadlines, Today offers to rebuild the tasks from them. A device with nothing in it never writes, so it can't clear the shared calendar or the backup. On wide screens the app stays one readable column.
- **Early reminder** (Settings → Calendar, 1 h before by default): besides the alert right at each deadline, Calendar alerts you this long before it (30 min, 1 h, 2 h or 1 day), on your iPhone, iPad, Mac and Apple Watch. Paced adds a small "⏰ … is due in 1 h" event at that time; the shortcut's Add New Event alert just needs to be *At time of event*.
- **iPhone gestures**: pull Today down to sync your calendar; swipe a task or project editor down to close it (it asks first if you changed something).
- **Projects**: group tasks, give the project a deadline, and see its total time to complete and finish date.
- **Calendar**: your events are read every time you open Paced from its icon, and with one tap your deadlines go into a **"Paced"** calendar with alerts, each on its own day. The study and work blocks Paced plans stay in the app unless you turn on *Work blocks in Calendar*. Tasks whose deadline has passed stop being planned until you mark them done or move the deadline.

No App Store, no Expo Go, no laptop, no fees. Your tasks are stored only on your iPhone (in Safari's storage for this site). Use **Settings → Backup and data → Back up tasks** now and then.

---

## Connect your calendar (one time, about 10 minutes)

Websites can't read the iPhone Calendar, but Apple's **Shortcuts** app can. You build one shortcut called **Paced Sync** and put it on your Home Screen as the Paced icon:

- **Tap the icon:** it reads your next 4 weeks of events in the background and opens Paced with them already loaded.
- **Tap Sync now** (or pull Today down and let go) when you want your latest deadlines in the "Paced" calendar (iPhone asks "Open in Shortcuts?" → Open, and you come straight back). Paced never opens Shortcuts by itself unless you switch on *Update Calendar automatically*.

The same steps are inside the app (Settings → Shortcut setup guide).

### Before you start
1. Open the Calendar app → Calendars → Add Calendar → name it exactly "Paced" (put it in iCloud). Your deadlines will live there.
2. Open the Shortcuts app → tap + → tap the name at the top → Rename → "Paced Sync" (exact spelling and capitals).
3. To add each action below, tap the search bar at the bottom, type the action name and tap it. To insert a variable (like Shortcut Input or Repeat Item), tap the field and pick it from the bar above the keyboard.

### Part 1: write the plan into your calendar
*These actions run only when Paced sends a plan.*

4. Add "If". Tap its first field → Shortcut Input. Set the condition to "has any value". If a line "Receive … input from Nowhere" appears at the top, tap Nowhere → turn on Share Sheet.
5. Inside the If (before "Otherwise"), add "Find Calendar Events". Add filter: Calendar is Paced. Add filter: End Date is in the next 60 days.
6. Add "Remove Events" (it uses the Calendar Events found above).
7. Add a second "Find Calendar Events" right under it (clear its input if it says "Filter …"). Set Start Date · is in the last · 30 · days, then Add Filter → Calendar is Paced. Then add another "Remove Events" under it. This clears blocks from past days, so a task you haven't finished doesn't stay behind on every day it was once planned, and finished or deleted tasks disappear too.
8. Add "Get Dictionary from Input" and set its input to Shortcut Input.
9. Add "Get Dictionary Value": Get Value for key events in Dictionary.
10. Add "Repeat with Each" and set it to the Dictionary Value from the step above.
11. Inside the Repeat: add "Get Dictionary Value": Value for key t in Repeat Item. Then add "Set Variable" and name it EvTitle.
12. Still inside: "Get Dictionary Value" for key s in Repeat Item, then "Set Variable" EvStart.
13. Still inside: "Get Dictionary Value" for key e in Repeat Item, then "Set Variable" EvEnd.
14. Still inside: add "Add New Event". Title: EvTitle. Start Date: EvStart. End Date: EvEnd. Calendar: Paced. Tap Show More → Alert: At time of event. (Paced times its events so that alert comes when you want: right at each deadline, plus the early reminder you pick in Paced → Settings → Calendar.)
15. Leave the "Otherwise" part empty.

### Part 2: read your events and open Paced
*These go at the very bottom, after "End If". (Built an older version with Copy to Clipboard? Delete Copy to Clipboard and Show Notification, then do the last two steps here.)*

16. Add "Find Calendar Events". Filters: Start Date is in the next 28 days · Is All Day is false. Sort by Start Date, Oldest First. Leave Limit off. (Paced ignores its own events when planning.)
17. Add "Repeat with Each" for those Calendar Events.
18. Inside, add "Text". Insert Repeat Item, tap it → Start Date → Date Format: ISO 8601, turn on Include ISO 8601 Time. Type |  then insert Repeat Item → End Date (same ISO 8601 format). Type |  then insert Repeat Item → Title.
19. After "End Repeat", add "Combine Text": combine Repeat Results with New Lines.
20. Add another "Text": type PACED-BUSY 1, press return, then insert Combined Text.
21. Add "URL Encode" (it encodes that Text).
22. Add "URL" (the plain one, blue link icon). Replace its address with https://karthiksundaram06.github.io/paced/#sync=done&result=  and straight after "result=" insert URL Encoded Text. Nothing after it.
23. Add "Open URLs". It should say "Open URL". (If you get "sharing … Calendar items is not allowed": Settings app → Apps → Shortcuts → Advanced → turn on Allow Sharing Large Amounts of Data.)

### Part 3: make it your Paced icon
*Opening Paced through this icon syncs your calendar every time, without any taps.*

24. Save the icon: open https://karthiksundaram06.github.io/paced/icon-512.png in Safari → long-press the image → Save to Photos.
25. In the shortcut, tap its name at the top (or ⓘ) → Add to Home Screen. Name it Paced, tap the small icon → Choose Photo → pick the Paced icon → Add.
26. If you added Paced to your Home Screen from Safari earlier, remove that icon (long-press → Remove App). From now on, open Paced only with the new icon.

### Part 4: back up your tasks to iCloud Drive
*So clearing Safari never loses your tasks, and your iPad gets them too. Do this once on your iPhone: the shortcut updates itself on your iPad.*

27. Add "Get File from Folder" and drag it to the very top, above "If". Set the folder to Shortcuts (iCloud Drive) and the path to paced-backup.txt. Tap the arrow (Show More) and turn off "Error If Not Found".
28. Add "Get Dictionary Value" and drag it inside the If, just above "Otherwise". Set it to Get Value for key data in Dictionary (tap the last field and pick the Dictionary from "Get Dictionary from Input").
29. Right under it, add "Save File" (it saves the Dictionary Value). Tap the arrow, turn off "Ask Where to Save", type the path paced-backup.txt, and turn on "Overwrite If File Exists".
30. In Part 2's "Find Calendar Events", delete the filter "Calendar is not Paced" if it's there. Paced still ignores its own events, but this lets it rebuild your tasks from your deadlines if they are ever lost.
31. Tap the Text that starts with PACED-BUSY. Put the cursor right before PACED-BUSY, insert the File variable (from Get File), then press return so PACED-BUSY starts its own line.
32. Check it: in Paced, pull Today down to sync (allow Shortcuts to use files: Always Allow), then do it once more. Settings → Backup and data now says when it was saved.

### Part 5 (optional): add tasks from the share sheet
*Share a Brightspace page, an email or any web page to Paced: it opens a new task with the name filled in and the deadline ready to pick. Do this once on your iPhone; your iPad and Mac get it too.*

33. In Shortcuts, tap + to make a new shortcut and name it "Add to Paced".
34. Tap ⓘ at the bottom and turn on "Show in Share Sheet". Tap Done.
35. Add "Get Name". It should say Get name of Shortcut Input.
36. Add "URL Encode". It encodes the Name.
37. Add "URL" and type https://karthiksundaram06.github.io/paced/#add= then, right after the =, insert the URL Encoded Text variable.
38. Add "Open URLs". Done.
39. Try it: in Safari open any page, tap Share, then Add to Paced (scroll the row of apps or tap More if you don't see it).

### Try it
40. Tap the new Paced icon. Allow calendar access the first time. Shortcuts flashes for a moment, then Paced opens in Safari with your events already in.
41. Every time you open Paced with that icon, your events refresh in the background, with no taps. To put your deadlines into the "Paced" calendar, tap Sync now (iPhone asks "Open in Shortcuts?": tap Open and you come straight back). Want that automatic? Settings → Update Calendar automatically.
42. If Shortcuts asks before removing events, turn on Settings app → Apps → Shortcuts → Advanced → Allow Deleting Without Confirmation.
43. Tip: Settings app → Apps → Safari → Close Tabs → After One Day, so old Paced tabs don't pile up.

### If something doesn't work

- **"Shortcut not found"**: the shortcut's name must be exactly `Paced Sync`.
- **Paced opens but says the events aren't from the shortcut**: the second Text action must start with the line `PACED-BUSY 1`, and the URL action must end with `#sync=done&result=` followed by *URL Encoded Text*.
- **"Dates are unreadable"**: in Part 2's Text action, Start Date and End Date need Date Format **ISO 8601** with **Include ISO 8601 Time** on.
- **Safari says "URI Too Long"**: the address in the URL action has `?sync=` instead of `#sync=`.
- **Shortcut runs but you stay in Shortcuts**: the last action must be **Open URLs** with the Paced address.
- **Paced keeps sending you to Shortcuts**: switch off Settings → Update Calendar automatically.
- **Blocks appear twice, a task shows up on every day before its deadline, or finished tasks stay in Calendar**: Part 1 needs both Find + Remove pairs ("in the next 60 days" and "in the last 30 days"), each filtered to Calendar is *Paced*, inside the If. Then tap Sync now once.

---

## How the planning works

1. **Free time** = your working hours (Settings, default 09:00–22:00, every day) minus your calendar events.
2. **Order**: earliest deadline first (a task inherits its project's deadline if that's sooner). Priority breaks ties. Tasks without a deadline go last.
3. **Blocks**: each task's remaining time is split into blocks (default 25–90 min) with a 10 min break after each.
4. **Status**: nothing shown = on track · *Tight* = fits, but little spare time before the deadline · *Behind* = less done than an even pace needed by now · *Needs more time* = the estimate is used up · *At risk* = finishes late, or only fits with over an hour above your daily limit.
5. **Suggested deadline** (no deadline set): projected finish + a safety margin (default 20%, at least 1 h), rounded up to the hour.
6. **Start by**: the latest time you could start and still finish, if you worked only on this task.

## For developers

Expo SDK 58 / React Native 0.88, exported as a static web app (react-native-web) to GitHub Pages. The same code also builds as a native iOS app (`src/calendar.ts` uses EventKit directly there).

```
App.tsx                      tabs + editors
src/scheduler.ts             planning engine (pure, tested)
src/pace.ts                  tracked time, your real pace, "Not now" (pure, tested)
src/quickAdd.ts, listAdd.ts  a task in one line, a pasted list (pure, tested)
src/repeat.ts                repeating tasks and steps (pure, tested)
src/search.ts                finding a task again (pure, tested)
src/colours.ts               accent colours and tinted themes (pure, tested)
src/calm.ts                  the countdown in words (pure, tested)
src/fiveMinutes.ts           Just 5 minutes (pure, tested)
src/shortcutBridge.ts        web ⇄ Shortcuts calendar bridge
src/store.tsx                data, timer, storage, sync
src/screens/, src/components/
public/                      page template, manifest, icons, offline service worker
tests/                       TZ=Europe/Amsterdam npx tsx tests/<name>.test.ts
```

Deploy: `npx expo export --platform web --output-dir dist` → push `dist/` to the `gh-pages` branch (the included GitHub Action does this on every push to `main`).
