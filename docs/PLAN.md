# RozBill: build plan for version 1

Build this in stages, in order. Stop after each one and wait for an OK.

**The app is ready to show after stage 9.** Do not wait for stages 10 to 12 before putting it on a resume.

| Stage | What you get at the end |
|---|---|
| 1. Setup and dashboard | **The dashboard on screen**, with sample data, online on a test link |
| 2. Database | All tables, and tests that prove shops are separate |
| 3. Sign up | Google login and a new shop |
| 4. Items | Add items by typing or scanning |
| 5. Billing | Make a real bill, take payment, share it |
| 6. Offline | Billing without internet, and safe sending later |
| 7. Shutter | Open the day, count and close. The Today page shows real numbers |
| 8. Udhaar | Customers, balances, payments, reminders |
| 9. Demo and online | A public link with a one-click demo shop, and a README |
| 10. Staff and a real shop | Staff login, and one real shop using it |
| 11. Photo to stock | AI reads a supplier bill, a person confirms |
| 12. Finish | Admin page, Hindi check, video, real numbers |

**Not in version 1:** online payments, GST filing, more than one branch, voice billing, returning part of a bill, printers.

## The flow

**First day**
1. Welcome and login on one page: a picture of a shop, "Continue with Google" and "Try demo shop".
2. Continue with Google.
3. English or Hindi.
4. Shop name, kind of shop, phone number, UPI ID (optional). "Create shop".
5. Add the first items by scanning or typing. Can be skipped.
6. A practice bill, which is never saved in the reports.
7. "Your shop is ready", with help to add RozBill to the home screen.

**Every day**
1. The shutter is closed. Slide it up, enter the cash in the drawer.
2. Bill: tap, search or scan items, then "Take payment", then Cash, UPI or Udhaar.
3. "Send on WhatsApp" or straight to the next customer.
4. At night: close shop, count the cash, see the day.

**Next time:** no login again. It opens on the shutter, or on Today if the shop is open.
**Staff:** open a link from the owner, log in with Google, and see only the bill page.

## Tools

| Part | Choice | Why |
|---|---|---|
| App | One Next.js app (App Router), strict TypeScript, Tailwind CSS | One address for pages, login and API. TrackYourLot had a separate API; here it would only make login and offline harder |
| Login | Better Auth with Google, and its anonymous login for the demo | Free, and the users stay in our own database |
| Database | Postgres on Neon, `pg`, plain SQL files | Same as TrackYourLot. Row-level security is easy to see in SQL |
| Checks | Zod, shared by the browser and the server | |
| Data on the phone | IndexedDB, through Dexie | |
| Works offline | Serwist, to keep the app itself on the phone. Use its Turbopack version | |
| Barcode | The browser's own barcode reader where it exists, else the `barcode-detector` package. Serve its files ourselves | iPhones have no built-in reader for web pages |
| Tests | Vitest, and Playwright for the browser | |
| Hosting | Vercel, with Neon's pooled connection | |

Use the same Node, Next.js, React and Tailwind versions as TrackYourLot unless something needs a newer one.

## Folders

```
app/             pages and app/api
components/      what is on the screens
lib/rules/       pure functions: money, totals, cash, discounts. No database, no browser
lib/phone/       the database on the phone, and sending
lib/words/       en.ts and hi.ts
server/          login, services (the rules in order), queries (the SQL)
db/migrations/   numbered SQL files
test/  e2e/      tests
docs/            this plan and the design guide
```

---

# The rules in detail

## Money and quantity
- Money: whole paise, in columns ending in `_paise`. ₹14 is `1400`.
- Quantity: whole pieces, grams or millilitres. An item has a `unit`: `piece`, `kg` or `litre`.
  The price is for one piece, one kg or one litre.
- Amount of a line: `price × quantity` for pieces, `price × quantity / 1000` for the others, rounded half up to a whole paisa.
- The total is rounded to the nearest rupee, and the difference is saved as `round_off_paise`.
- Payments and udhaar together are always exactly the total.

## The shop day
It runs from 4:00 to 4:00 India time, so a shop that closes at 00:30 is still in the same day. `shop_day` is a date, worked
out from the time on the bill. This works the same offline and on two phones.

## Expected cash
```
cash at opening + cash from bills + udhaar paid in cash + cash in
  - cash out - cash given back for cancelled bills
```
UPI and udhaar are not in it. The difference is `counted - expected`.

## Profit
`amount of the line - cost of the line`, less discounts, plus or minus the round-off. The cost is the item's cost when the bill reaches the server, and is
saved with the bill. An item without a cost is left out, and the screen says so: "Profit without 3 items that have no cost."

## Stock
The sum of `stock_movements`. It can go below zero, because a sale that happened is never refused. Then the owner sees
"Maggi: 2 sold more than you had. Count again?" An item can also have stock switched off.

## Roles
| | Owner | Staff |
|---|---|---|
| See the Today page | yes | no |
| Make a bill, take payment, add a customer | yes | yes |
| See prices and whether an item is in stock | yes | yes |
| Quick-add an item that is missing, while billing | yes | yes, without a cost. The owner sees "New from staff" |
| Give a discount | yes | up to the limit the owner sets (0 at first) |
| Record udhaar that a customer pays | yes | yes |
| Open the shop | yes | yes |
| See cost, profit, reports. Change prices, stock, staff | yes | no |
| Cancel a bill, close the shop, cash in and out | yes | no |

## How offline works
1. The phone keeps a copy of items (without costs on a staff phone), customers and their balances.
2. Everything a person does while selling is an **operation**, with an id made on the phone. It is saved on the phone first, and
   the screen goes on at once. Kinds: `bill.create`, `bill.cancel`, `udhaar.receive`, `customer.create`, `customer.phone`,
   `item.quick_add`, `day.open`, `cash.move`.
3. When there is internet, the phone sends its operations in order to `POST /api/sync`. Each is one transaction.
4. The server writes the id in `operations`. An id it already has gets the same answer again, and nothing changes. The same id
   with different content is refused.
5. Only after the server says yes does the phone mark it as sent.
6. If the server refuses one (for example too much discount), it stays on the phone in "Needs a look", with the reason.
   Later ones that do not need it still go. Nothing disappears silently.
7. Then the phone fetches what changed since its last time.

- Send when the app opens, when internet returns, after each operation, and every 30 seconds while something waits. Do not
  depend on background sync, because iPhones do not have it.
- Ask the browser to keep the data (`navigator.storage.persist()`), and ask people to add the app to the home screen.
  Without that, a browser may delete old data.
- Bill numbers: each phone gets a letter from the server at its first login, and counts by itself: `A-102`, `B-57`.
- Logging out is refused while something waits. Each shop and person has their own database on the phone.
- The first login, changing items, photos and closing the shop need internet, and the screen says so.
- The bill keeps the price the customer paid, even if the owner changed it meanwhile. The server works out all the sums again
  itself and never trusts a total from the phone.
- Someone removed from the shop gets no new data. Their bills from before that time are still accepted.

---

# Database

## How shops are separated
- Two database roles. The Neon owner role (`neondb_owner`) runs migrations only: it skips row-level security.
  The app uses `rozbill_app`, which owns nothing and has no `BYPASSRLS`.
- Every request works inside a transaction that begins with
  `select set_config('app.shop_id', $1, true), set_config('app.user_id', $2, true), set_config('app.role', $3, true)`.
  `true` means "only for this transaction", which is needed with a pooled connection.
- The server reads the role from `shop_members`. It never believes a shop or role sent by the browser.
- Every shop table has `shop_id not null`, and row-level security both `enable`d and `force`d. The policy has `using` and `with check`.
  If no shop is set, there are no rows.
- Foreign keys include the shop, `foreign key (shop_id, item_id) references items (shop_id, id)`, so that a bill can never point
  to an item of another shop.
- What must cross this line is a small `security definer` function with a fixed `search_path`: listing my shops, joining with an invite,
  making a shop, saving the cost of a bill, making a demo shop, deleting a shop, admin totals. Nothing else.

## Tables

All ids are UUIDs. All have `created_at`.

| Table | Columns that matter |
|---|---|
| Better Auth's own tables | Users (`isAnonymous`: a visitor of the demo), sessions, accounts. Only the login code uses them |
| `shops` | `name`, `kind`, `phone`, `upi_id`, `staff_discount_limit_percent`, `is_demo`, `expires_at`, `visitor` (a print of the address, for the limit of demo shops) |
| `shop_members` | `shop_id`, `user_id`, `role` (`owner`, `staff`), `name`, `language`, `removed_at` |
| `invites` | `shop_id`, `token_hash`, `expires_at`, `used_at`. The link itself is never saved |
| `devices` | `shop_id`, `user_id`, `letter`, `last_seen_at`. `unique (shop_id, letter)` |
| `items` | `name`, `barcode`, `category`, `unit`, `price_paise`, `picture`, `colour`, `counts_stock`, `low_at`, `added_by_staff`, `archived_at`, `updated_at`. Barcode unique in one shop |
| `item_costs` | `item_id`, `cost_paise`. A table of its own, with a policy that needs `app.role = 'owner'` |
| `customers` | `name`, `phone` |
| `bills` | `number`, `device_id`, `made_by`, `sold_at`, `shop_day`, `subtotal_paise`, `discount_paise`, `round_off_paise`, `total_paise`, `customer_id`, `cancelled_at`, `cancelled_by`. `unique (shop_id, number)` |
| `bill_items` | `bill_id`, `item_id`, `name`, `unit`, `quantity`, `price_paise`, `amount_paise`: copies, so old bills never change |
| `bill_item_costs` | `bill_item_id`, `cost_paise`. Owner only, like `item_costs` |
| `payments` | `kind` (`bill`, `udhaar`, `refund`), `method` (`cash`, `upi`), `amount_paise`, `bill_id`, `customer_id`, `shop_day`, `received_at` |
| `udhaar_entries` | `customer_id`, `kind` (`given`, `paid`, `cancelled`), `amount_paise` with a sign, `bill_id`, `payment_id` |
| `stock_movements` | `item_id`, `kind` (`start`, `sale`, `cancel`, `purchase`, `correction`), `quantity` with a sign, `bill_id`, `supplier_bill_id`, `note` |
| `cash_movements` | `direction`, `amount_paise`, `reason`, `shop_day` |
| `day_sessions` | `shop_day`, `opening_cash_paise`, `opened_by`, `opened_at`. `unique (shop_id, shop_day)` |
| `day_closes` | `shop_day`, `counted_paise`, `expected_paise`, `closed_by`. A new row for every count; the newest is the one that counts |
| `supplier_bills` | `supplier`, `bill_number`, `status`, `ai_result`, `confirmed_result`, `confirmed_by` |
| `problems` | `role`, `page` (without ids), `version`, `message`: from "Something wrong?". `npm run db:problems` shows them |
| `ai_uses` | `shop_id`, `day`, `photos`. For the daily limit |
| `operations` | `id` (from the phone), `device_id`, `kind`, `content_hash`, `result` |
| `pictures` | `bytes` (small, made on the phone), `type`. `photo_id` on `shops`, `shop_members` and `items` points to it |
| `request_counts` | `who`, `minute`, `count`. For the limit of requests, and emptied by itself |

Let the database guard the rules too: `check` for amounts and quantities, the unique keys above, and no `update` or `delete` right for the app
on `stock_movements`, `udhaar_entries`, `payments`, `cash_movements`, `day_closes`, `bill_items` and `operations`.
Index what the screens ask for: `bills (shop_id, shop_day)`, `stock_movements (shop_id, item_id)`,
`udhaar_entries (shop_id, customer_id)`.

---

# Stages

## Stage 1: Setup and dashboard

Do this in two steps, 1A and 1B, and stop after each.

**Build, 1A: setup**
- `.gitignore` in the very first commit, before any password exists.
- The Next.js app, strict TypeScript, ESLint, Prettier, Vitest, Playwright, and `npm run check` that runs them all.
- The colours, fonts and parts that `docs/DESIGN.md` says to copy from TrackYourLot.
- A page `/parts` with every part in light and dark: buttons, tabs, fields, window, message, item tile. Only in development.
- The RozBill logo from the design in `docs/reference/design/`.
- `lib/words` for English and Hindi, with types, so that a missing Hindi text is an error.
- GitHub Actions with a temporary Postgres. A Vercel project with a test link, because the camera and offline mode need HTTPS on a phone.

**Build, 1B: the dashboard**
- The frame: sidebar on a computer, five tabs at the bottom on a phone. Today, Bill, Items, Udhaar, More.
- The Today page and the Bill page, exactly as in `docs/reference/design/`, on a computer and on a phone.
- All data comes from one file, `lib/sample.ts`, with the same shape the real data will have. No login and no database yet.
- The bill works on the screen: tap items, plus and minus, search, take payment, done. Nothing is saved.
- Items, Udhaar and More show only their title and an empty state.
- A small line "Sample data" at the bottom of Today, until the real data is there.

**Done when**
- [ ] `npm run check` passes on my computer and on GitHub.
- [ ] Today and Bill look like the pictures at 1440px and 390px, and nothing is cut off at 360px. Claude Code lists what differs.
- [ ] Dark and light work, and the browser remembers the choice.
- [ ] A Playwright test adds three items and gets to "Bill done".
- [ ] I opened the test link on my phone and clicked through a bill.

**Explain it back:** What is in `.env`, and why is it not in Git? What do CSS variables do for the two themes?

## Stage 2: Database

**Build**
- The migrations for all tables, roles, policies and functions above, and the script that runs them.
  Start from TrackYourLot's `db/run.ts`. A Neon `dev` branch.
- `inShop(member, work)`: the one function that starts a transaction, sets the shop, the person and the role, and commits. All shop queries go through it.
- Seed data: two shops with items, customers and bills.
- A script that refuses to reset a database marked as live, as in TrackYourLot.

**I write this:** the policy for `items`, with `using` and `with check`. Then Claude Code writes the others the same way.

**Done when**
- [ ] A test goes through **every** table in the database and fails if one has no `shop_id`, no forced row-level security or no policy. A short list names the exceptions.
- [ ] As shop A: reading, changing, adding and deleting rows of shop B all fail or find nothing. With no shop set, there are no rows.
- [ ] A bill in shop A can not use an item of shop B.
- [ ] As staff, `item_costs` and `bill_item_costs` are empty.
- [ ] A test shows that the app's role is not the owner and can not bypass row-level security.

**Explain it back:** What does row-level security do if I forget a `where shop_id`? Why must the app not use `neondb_owner`?
Why is `true` needed in `set_config`?

## Stage 3: Sign up

**Build**
- The screens of "First day", 1 to 4 and 7: welcome, Google, language, shop, ready.
- Help me set up Google login step by step, for my computer and for the live link. Ask Google only for name and email.
- Creating a shop: the shop, the owner and the first device in one transaction.
- The frame of stage 1 now shows the real shop and the real person.
- Someone in two shops can switch, as with the factory switcher.
- The shutter as a picture. Sliding it comes in stage 7.

**Done when**
- [ ] A new Google account has a shop in under 2 minutes on my phone.
- [ ] Coming back opens the shop without a login.
- [ ] Changing the shop id in the address shows "not found".
- [ ] Leaving halfway and coming back continues at the same step.

**Explain it back:** What happens between pressing "Continue with Google" and seeing my shop? How does the server know my role?

## Stage 4: Items

**Build**
- Add and change an item: picture, name, unit, price, cost, stock, barcode, "tell me when fewer than". Only name and price are required.
- Scanning with the phone's camera. If the camera is refused, explain it and offer typing.
- After a scan of something new: the form with the barcode filled in. The next scan follows at once, to add many quickly.
- The list with search, All and Low stock. An item's page with its stock changes and "Correct the stock".
- Step 5 of the first day.
- 40 common kirana items to tick, without prices, so nobody starts from nothing.

**I write this:** `lineAmount(price, unit, quantity)` and `formatMoney(paise)`, with tests for 250 g, half a paisa and lakhs.

**Done when**
- [ ] 10 real packets are added in under 5 minutes on my phone.
- [ ] Scanning works on one Android phone, and on an iPhone if I can borrow one.
- [ ] Correcting the stock adds a movement. It does not change an old one.
- [ ] The same barcode can be used in two shops, but not twice in one.

**Explain it back:** Why paise and not rupees with decimals? Why is stock not just one number in `items`?

## Stage 5: Billing

The screens exist since stage 1. This stage makes them real.

**Build**
- The database on the phone, with items and customers. The bill page reads from it instead of `lib/sample.ts`, and never straight from the server.
- The bill page, loose items, the bill, discount, payment (cash with change, UPI with a QR code, udhaar, part and part), and "Bill done".
- An unknown barcode opens a small form for name and price without losing the bill.
- `bill.create` as an operation, `POST /api/sync`, and the service that saves the bill, stock, payments, udhaar and costs in one transaction.
- The QR code is made on the phone from the shop's UPI ID and the amount, so it works offline.
- "Send on WhatsApp": opens WhatsApp with the bill as text (`wa.me`). The person presses send. No WhatsApp API.
- The list of bills, one bill, and cancelling it: stock comes back, payments are given back, udhaar goes down, the bill stays.
- The practice bill of the first day. It is never sent.

**I write this:** `billTotals(lines, discount)`: the subtotal, the discount, the rounding and the total. The phone and the server both use it.

**Done when**
- [ ] A bill with three items takes under 10 seconds.
- [ ] If any part of saving fails, nothing of the bill is saved.
- [ ] A wrong total sent by the phone is refused.
- [ ] ₹200 cash and ₹100 udhaar on one bill of ₹300 works.
- [ ] After changing a price, old bills still show the old one.
- [ ] Cancelling twice gives back only once.

**Explain it back:** What is in the transaction of one bill? Why does the server add up the bill again?

## Stage 6: Offline

**Build**
- The app opens without internet, also after the phone was restarted.
- Sending, exactly as in "How offline works", with "3 waiting" and "Needs a look".
- Two phones in one shop: changes of one reach the other. Oversold items warn the owner.
- When a new version of the app is out, it changes only when no bill is open and it can still read bills that wait.

**I write this:** the part of the sync service that decides about an id: new, seen before with the same content, or seen before with different content.

**Done when**
- [ ] A Playwright test goes offline, makes 5 bills, closes the page, opens it again, goes online: exactly 5 bills on the server.
- [ ] The answer of the server is lost and the phone sends again: still one bill, and the stock went down once.
- [ ] The same operation sent 10 times at the same moment makes one bill.
- [ ] Two offline phones sell the last item: two bills, stock -1, and a warning for the owner.
- [ ] I tried it on my real phone in flight mode, installed on the home screen.

**Explain it back:** The phone sends a bill and the internet dies before the answer. What happens? Why does the phone make the id?

## Stage 7: Shutter

**Build**
- The shutter that slides up, the button for it, the opening cash, and `day.open`. If two phones open the same day, the first counts.
- Billing on a closed day is allowed after one question: "The shop is closed. Open it now?"
- Cash in and cash out, with a reason: paid a supplier, taken home, change brought, other.
- Close shop: count, then the difference, sales by cash, UPI and udhaar, profit, best sellers.
- Before closing: send what waits, and name other phones that were not seen for a while: "Phone B was last here at 6:20 pm."
- A bill that arrives after closing goes to its own day, which then shows "1 bill came later" with the new numbers.
- If the last day was never closed, ask in the morning: "Count it now" or "Skip".
- The Today page with real numbers: sales, profit, how it was paid, cash in the drawer, best sellers, running low, udhaar, latest bills.
  Then delete `lib/sample.ts`. Only the owner gets this page.
- Day reports: a list of days, with the same view.

**I write this:** `expectedCash(...)`, with a test for every line of the formula.

**Done when**
- [ ] Opening ₹500, cash bills ₹1,000, UPI ₹300, udhaar ₹200, udhaar paid in cash ₹100, a supplier paid ₹400: expected is ₹1,200.
- [ ] A bill at 00:30 belongs to the day before.
- [ ] A cancelled cash bill lowers the expected cash.
- [ ] The shutter works with a finger, a mouse, the keyboard and "reduce motion".

**Explain it back:** Why is UPI not in the expected cash? Why save every count and not only the last?

## Stage 8: Udhaar

**Build**
- Customers with balances, search, and a page with every change and its bill.
- Payment received, in part or in full, cash or UPI, also offline.
- A reminder that opens WhatsApp with a polite text in the chosen language. The owner reads it and sends it himself.
- Add a missing phone number at that moment.

**I write this:** the SQL query that lists customers who owe something, highest first, with the date of the last payment.

**Done when**
- [ ] ₹500 udhaar, ₹200 paid, ₹100 bill cancelled: the balance is ₹200.
- [ ] A test shows that every balance is the sum of its entries.
- [ ] More than the balance can only be paid after a clear question, and then shows as "₹50 in advance".

**Explain it back:** Why is the balance calculated? How does a payment reach the cash count of the day?

## Stage 9: Demo and online

**Build**
- "Try demo shop": no Google login. Each visitor gets a copy of their own, with 30 days of believable sales, that is deleted after 24 hours.
  Opening the link again on the same phone shows the same copy.
- Limits: demo shops per visitor and in total, items and bills per shop, requests per minute. Delete old demo shops once a day and also when a new one is made.
- The live database on its own Neon branch, marked as live. The app's role there too.
- Security headers, a short privacy page (what is saved, who sees it, how to delete a shop), and "Delete my shop".
- "Download my data": bills, items and udhaar as CSV files, so that a real shop is never locked in.
- Title, description and preview picture for shared links.
- The README, in this order: one sentence and the live link, a picture, what it does, a small diagram, the hard problems and
  what each solution costs (shops, offline, stock), how to run it, how to test it, what is left out and why, and how AI was used.

**I write this:** the "hard problems" part of the README, in my own words.

**Done when**
- [ ] The link opens a full demo shop in a private window within a few seconds, on a laptop and a phone.
- [ ] Two visitors can not see each other's changes.
- [ ] A deleted demo shop leaves no rows in any table.
- [ ] No password or key is anywhere in the Git history.
- [ ] Someone else can run the project with the README alone.

**It is now ready to show to people. Put it on the resume.**

## Stage 10: Staff and a real shop

**Build**
- Staff page: invite by link (works once, for 48 hours), the discount limit, remove someone.
- The staff view: Bill, Udhaar and More, without anything of the owner.
- A small "Something wrong?" button that sends me a message with the page and the app version, but no customer data.
- Then **stop building**. I give it to one real shop for a week, sit there for an hour, and write down what goes wrong. We fix the five worst things.

**Done when**
- [ ] A test logs in as staff and checks every answer of the server: no cost, no profit.
- [ ] Every action that only an owner may do is refused for staff by the server, not only hidden.
- [ ] A used or old invite does not work.
- [ ] One real shop made real bills on 5 different days.

**Explain it back:** What would a clever staff member see in the browser's network tab?

## Stage 11: Photo to stock

First compare the current vision models: price per photo, free limits, whether they train on our photos, and Hindi. Show me a short table, and I choose.
Supplier bills are private, so do not use a service that trains on them. Keep the model behind one function, so that it can be changed.

**Build**
- Take a photo, make it smaller on the phone, send it. The photo is not kept after reading.
- The answer has a fixed form, checked with Zod: supplier, number, lines with name, quantity, unit, cost, amount.
- Mark a field as "please check" when the model is unsure, or when quantity × cost is not the amount, or the lines do not add up to the total. Do not rely on the model's own feeling alone.
- Match each line to an item of the shop. A new name is suggested as a new item. Next time it remembers.
- The owner corrects and confirms. Only then: stock movements and new costs, in one transaction. Confirming twice adds once.
- Text in the photo is only data. It can never tell the app to do something.
- A warning when the same supplier and number come again. A limit of photos per shop per day.
- The demo shop has one sample bill with a saved answer, so that visitors cost nothing.
- `npm run measure-ai`: runs over 50 real supplier bills with the right answers written by hand, and prints how many fields are right.
  The bills stay on my computer, outside Git. Only the result goes in the README.

**I write this:** the function that decides which fields need a check, with tests.

**Done when**
- [ ] No way exists to change stock from a photo without a person confirming, and a test proves it.
- [ ] The accuracy on 50 real bills is in the README, also where it is poor.
- [ ] A blurred photo gives a clear message, not made-up lines.

## Stage 12: Finish

**Build**
- The admin page for me: shops joined, shops active in the last 7 days, total bills. Demo shops are not counted. It shows no names and no sales.
  Who is admin is set in the environment, by email.
- All Hindi texts read by someone who speaks it every day.
- A check of speed on a cheap Android phone, and of everything with the keyboard and a screen reader.
- README: the real numbers, pictures, and the link to the video.

**Done when**
- [ ] 3 to 5 real shops have joined.
- [ ] The video is 2 minutes: open the shutter, bill in flight mode, back online, photo to stock, close with the cash count.
- [ ] I can explain every hard problem in the README without reading it.

---

## What to type for each stage

**To start a stage** (change the number)

> Start stage 1 of docs/PLAN.md. First tell me in simple words what you will build and why. Wait for my OK, then
> build it. Stop at the parts marked "I write this". At the end, go through the "Done when" list and show me how you
> checked each point.

**When I am stuck on my part**

> I am stuck on my part of this stage. Give me a hint, not the solution. This is what I tried and what happened:

**Before the next stage**

> Ask me the "Explain it back" questions for this stage, one at a time. Correct me where I am wrong.
