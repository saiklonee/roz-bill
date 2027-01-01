<p align="center">
  <img src="app/icon.svg" alt="" width="96" height="96">
</p>

<h1 align="center">RozBill</h1>

<p align="center">
  <em>Shutter uthao, dukaan chalao.</em><br>
  Billing, stock and the udhaar book for small Indian shops, on the phone they already have.
</p>

<p align="center">
  <a href="https://roz-bill.vercel.app"><strong>Open RozBill</strong></a> ·
  <a href="https://roz-bill.vercel.app/demo">Try a demo shop</a> ·
  <a href="docs/PLAN.md">The plan</a> ·
  <a href="docs/DESIGN.md">The design</a>
</p>

<p align="center">
  <a href="https://github.com/saiklonee/roz-bill/actions/workflows/check.yml"><img src="https://github.com/saiklonee/roz-bill/actions/workflows/check.yml/badge.svg" alt="Tests"></a>
</p>

![The page Today on a computer and on a phone](docs/pictures/today.webp)

## Why

A kirana shop makes many small sales a day. The bills are on paper, the udhaar is in a notebook, and at night nobody
knows why the drawer is ₹50 short. RozBill puts all of that on one phone, in English or Hindi, and it does not stop
when the internet does.

**Try it:** the [demo shop](https://roz-bill.vercel.app/demo) needs no login. Every visitor gets a shop of their own with 30 days of
bills. Change whatever you like, it is deleted after 24 hours.

## What it does

![A bill, the payment, the items and the udhaar book on a phone](docs/pictures/phone.webp)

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

## Built with

| For              | What                                                              |
| ---------------- | ----------------------------------------------------------------- |
| Pages and API    | Next.js 16, React 19, TypeScript, Tailwind CSS 4                  |
| Database         | PostgreSQL on Neon, with row-level security and plain SQL         |
| Without internet | A service worker, and IndexedDB through Dexie                     |
| Login            | Google, through Better Auth                                       |
| Photos of bills  | Claude Haiku 5.5, and zod to check what it answers                |
| Tests            | Vitest with a real PostgreSQL, and Playwright at two screen sizes |
| Online           | Vercel. Everything except the photos runs on free plans           |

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

### Many shops in one database

**What goes wrong:** one forgotten `where shop_id = ...`, and a shop sees the sales of another.

**What I did:** every table has a `shop_id`, and PostgreSQL itself refuses rows of another shop with row-level security
([db/migrations](db/migrations)). The app logs in as a role that cannot switch this off. Each request says in its
transaction which shop and which person is asking ([server/db.ts](server/db.ts)). Cost prices are in tables of their own that only
the owner can read, so staff do not get them from the server at all.

**What it costs:** the shop must be set in every transaction. PostgreSQL also guesses badly for a shop that is new: one
report took 17 seconds until I asked for the bills of the day first ([server/days.ts](server/days.ts)).

### Selling without internet

**What goes wrong:** the internet stops in the middle of a sale. The phone sends the bill again, and now there are two.

**What I did:** a bill gets its id and its number on the phone, before anything is sent ([lib/phone](lib/phone)). Each phone has a letter
of its own, so A-12 and B-12 are never the same bill. The server remembers every id. The same bill sent ten times is saved
once, and a bill, its stock, its payment and its udhaar are saved together or not at all. A bill that is not sent yet is
never deleted, and the app says how many are waiting.

**What it costs:** the phone can show old stock, and two phones can both sell the last packet.

### Stock that is always right

**What goes wrong:** two people change the number 10 at the same moment, and one change is lost. Later nobody can say why
the number is wrong.

**What I did:** nobody types over a number. Stock is a list of changes, such as "sold 2", "supplier brought 24" and "counted, 1
less", and the app adds them up. Udhaar works the same way. Each change says when it happened and which bill it belongs to.

**What it costs:** adding up is more work than reading one number, and stock can go below zero when something was sold
that was never entered. The app then tells the owner, and does not stop the sale.

### A photo that becomes stock

**What goes wrong:** the model reads 24 as 21 and is sure about it.

**What I did:** the app does not trust how sure the model is. It does the sums again: quantity × cost must be the amount, and all lines
must be the total ([lib/rules/bill-checks.ts](lib/rules/bill-checks.ts)). What does not fit is marked, and nothing reaches the
stock until the owner confirms.

**What it costs:** a wrongly read name breaks no sum, so a person still has to look at every line.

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
them, one stage at a time, and I approved each stage before the next one began. It also helped to write this page. The
picture on the first page was made with an image model.

In the app itself, Claude Haiku 5.5 reads photos of supplier bills. It only suggests: a person checks every line before
the stock changes. `npm run measure-ai -- "a folder of bills"` counts how many fields it reads right. It was **not measured
on real bills yet**.
