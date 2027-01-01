# RozBill

Billing, stock and the udhaar book for small Indian shops, on the phone they already have:
**[roz-bill.vercel.app](https://roz-bill.vercel.app)**. Tap "Try demo shop" for a full shop of your own, without a login.

![The page Today on a computer and on a phone](docs/pictures/today.png)

_Shutter uthao, dukaan chalao._

## What it does

- **Bills** in a few taps or with the camera as a barcode scanner, paid with cash, UPI or udhaar. The bill goes out on WhatsApp.
- **Works without internet.** Bills are saved on the phone and sent later, and the app says how many are waiting.
- **Stock** goes down with every bill, and the app says what runs low. Items have categories, and loose goods such as rice are sold
  by weight.
- **Photo to stock:** a photo of a supplier bill becomes lines that the owner checks. Nothing changes before they confirm.
- **Udhaar book:** who owes how much, every payment, and a reminder on WhatsApp.
- **The shop day:** open the shutter with the cash in the drawer, close it at night, and see if cash is short.
- **Staff:** the owner invites them with a link. They make bills and never see cost prices or profit.
- English and Hindi, dark and light, phone and computer.
- The owner can download everything as CSV files, and delete the shop.

Udhaar is what a customer takes now and pays later. The app makes bills, not tax invoices: it does not do GST.

## How it fits together

```mermaid
flowchart LR
  subgraph Phone
    Pages[Pages, React] --> Store[(IndexedDB:<br>items, customers,<br>waiting bills)]
    Worker[Service worker:<br>pages for offline]
  end
  subgraph Vercel
    Next[Next.js:<br>pages and API]
  end
  subgraph Neon
    DB[(PostgreSQL with<br>row-level security)]
  end
  Store -- "waiting bills, each with its own id" --> Next
  Next -- "items, customers, stock" --> Store
  Next -- "as a role that sees one shop" --> DB
  Google[Google login] --- Next
  Next -- "photo of a supplier bill" --> Claude[Claude Haiku 5.5]
```

| Folder          | What is in it                                                            |
| --------------- | ------------------------------------------------------------------------ |
| `app`           | The pages and the API                                                    |
| `components`    | What is on the screens                                                   |
| `lib`           | Rules for money and the shop day, the words, and `lib/phone` for offline |
| `server`        | Everything that talks to the database                                    |
| `db/migrations` | The tables, the separation of shops, and the rights of the app           |
| `test`, `e2e`   | Tests of the rules and the database, and tests in a real browser         |

## The hard problems

<!--
  I write this part in my own words. For each one: what goes wrong without it, what I did, and what it costs.

  Shops: every table has shop_id and row-level security (db/migrations). The app logs in as rozbill_app, which can not
  go around it. asMember in server/db.ts says who is asking. Costs are in tables of their own, for the owner only.
  Cost: the shop is set in every transaction, and the planner guesses badly for new shops (billsOfDay in server/days.ts).

  Offline: ids and bill numbers are made on the phone (lib/phone). The table operations remembers every id, so sending
  twice changes nothing. Cost: the phone can show old stock, and two phones can sell the last item.

  Stock: a list of changes that is added up, never a total. Cost: adding up is more work than reading a number, and
  stock can go below zero. Then the owner is told.

  Photo to stock: the model can be sure and wrong. fieldsToCheck in lib/rules/bill-checks.ts does the sums again: quantity ×
  cost must be the amount, and the lines must be the total. Only confirmSupplierBill in server/supplier-bills.ts writes stock.
  Cost: a wrong name breaks no sum, so a person still has to look.
-->

### Many shops in one database

_To be written._

### Selling without internet

_To be written._

### Stock that is always right

_To be written._

## Run it

You need [Node.js](https://nodejs.org) 26 or newer and [Docker](https://www.docker.com/products/docker-desktop/), which runs the database.

```bash
git clone https://github.com/saiklonee/roz-bill.git
cd roz-bill
npm ci
cp .env.example .env
```

Fill in `BETTER_AUTH_SECRET` in `.env`. This makes one:

```bash
node -e "console.log(crypto.randomBytes(32).toString('base64'))"
```

Then start the database, make the tables, and start the app:

```bash
npm run db:start
npm run db:migrate
npm run dev
```

Open <http://localhost:3000> and tap "Try demo shop". That needs nothing else.

To log in with Google, make a client at [console.cloud.google.com](https://console.cloud.google.com) with the redirect address
`http://localhost:3000/api/auth/callback/google`, and put its two values in `.env`.

To read photos of supplier bills, put a key from [platform.claude.com](https://platform.claude.com) in `.env`. Every photo
costs a little. Without a key there is no button for it, and the demo shop still has its sample bill.

## Test it

The tests make databases of their own in the same Docker container.

```bash
npm run db:start
npx playwright install chromium
npm run check
```

`npm run check` runs everything: the code style, the types, the tests of the rules and the database, the build, and the
tests in a real browser at the size of a phone and of a computer. GitHub runs the same on every push. `npm test` runs
only the tests of the rules and the database.

## What is left out, and why

- **GST invoices.** They have rules of their own, and most very small shops do not need them.
- **Taking money.** The app shows a UPI code, but it can not see whether the money came. The shopkeeper confirms it.
- **Messages by itself.** WhatsApp opens with the text, and a person sends it. Automatic messages cost money.
- **An app from the app store.** The website can be put on the home screen, and it opens without internet.

## How AI was used

I decided what to build, for whom, and the rules that must never break: they are in [CLAUDE.md](CLAUDE.md),
[the plan](docs/PLAN.md) and [the design guide](docs/DESIGN.md). Claude Code wrote most of the code and the tests from
them, one stage at a time, and I approved each stage before the next one began.

In the app itself, Claude Haiku 5.5 reads photos of supplier bills. It only suggests: a person checks every line before
the stock changes. `npm run measure-ai -- "a folder of bills"` counts how many fields it reads right. It was **not measured
on real bills yet**.
