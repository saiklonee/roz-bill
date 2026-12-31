# RozBill

The name on every screen is **RozBill** (one word). Only the repo is called `roz-bill`.

A billing and stock app for small Indian shops. The owner opens the shutter in the morning, makes bills all day
(also without internet), keeps the udhaar book, and counts the cash at night.
Tagline: "Shutter uthao, dukaan chalao."

It is a portfolio project that 3 to 5 real shops should use. The person building it has to be able to explain
every part of it, so clear code matters more than clever code.

## Read first
- `docs/PLAN.md`: the stages, the screens, the database and the rules. Follow it.
- `docs/DESIGN.md`: how every screen looks and what it says. Read it before any work on a screen.
- `docs/reference/design/`: the approved dashboard, as pictures and as pages to open in a browser. Do not change this folder.
- The look comes from https://github.com/saiklonee/track-your-lot (my own project). Clone it in a folder
  **outside** this repo to read it. Copy only the parts that `docs/DESIGN.md` names.

## How to work
- Do one stage of `docs/PLAN.md` at a time. Then stop and wait for my OK.
- Before a stage, tell me in simple words what you will build and why. Keep it short.
- Parts marked **I write this** are mine. Set up the file, the types and the failing tests, explain the
  idea, and stop. Do not write the solution unless I say "write it for me". Then review what I wrote.
- After a stage, tell me what works, what does not, and how I can check it myself. Then ask me the
  "Explain it back" questions, one at a time, and correct me where I am wrong.
- Say that a test passed only if you ran it.
- When I must do something myself (Google, Neon, Vercel), give me the exact clicks, one step at a time.
- Check the current docs of a library before you use it. Do not rely on memory.
- Use free plans only. Ask before adding a paid service or a library that is not in the plan.
- If the plan is wrong or unclear, say so and ask. Do not quietly do something else.

## Rules that must never break
1. One shop can never see or change the data of another. Every shop table has `shop_id` and row-level security,
   and the app connects with a role that cannot bypass it.
2. Staff never receive cost prices or profit from the server. Hiding them on the screen is not enough.
3. Money is a whole number of paise. Quantity is a whole number of pieces, grams or millilitres. Never a decimal.
4. Everything made on a phone gets its id on the phone. Sending it twice changes nothing the second time.
5. A bill, its stock, its payment and its udhaar are saved in one transaction, or not at all.
6. Stock and udhaar are lists of changes that are added up. Nobody types over a total.
7. Old bills keep their old names and prices. A cancelled bill stays in the list, marked as cancelled.
8. A bill that is not sent yet is never deleted from the phone, and the app says how many are waiting.
9. AI never changes stock. A person checks and confirms first.
10. SQL values always go in as parameters, never by joining strings.

## Words
- **Udhaar**: goods taken now and paid later. **Udhaar book**: who owes how much.
- **Shutter up / down**: opening and closing the shop day.
- **Shop day**: from 4:00 in the morning to 4:00 the next morning, India time.
- **Short**: cash or stock is less than it should be.
- **Waiting**: saved on the phone, not yet on the server.
- Call it a "bill", never a "tax invoice". The app does not do GST.

## Design
The full guide is `docs/DESIGN.md`. The rules people forget most:
- Phone first. Check every screen at 360px wide before the computer.
- Orange means one thing only: something is short (cash or stock). Do not use it for anything else.
- Blue `#0e61db` is the main colour. Dark and light both work.
- Text contrast 4.5:1, everything works with the keyboard, and touch targets are at least 44px.
- No text is written directly in a component. It comes from the English and Hindi word files.

## Git
- This repo is public. Never commit `.env`, passwords, keys, or a real shop's data or bills.
- Keep `.env.example` up to date.
- 15 to 25 commits for the whole project, 25 at most. Put 3 or 4 features in one commit if needed, with a clear message.
  Ask before you push.
