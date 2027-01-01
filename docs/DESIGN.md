# RozBill: design guide

Read this before building any screen. The look is the dashboard of
[TrackYourLot](https://github.com/saiklonee/track-your-lot): calm, solid, slightly raised, like real keys.
If something is not covered here, reuse a part that already exists instead of inventing a new style.

**The approved design is in `docs/reference/design/`:** pictures of the dashboard, and the same screens as `.html` files that
work in a browser. Take exact sizes, colours, icons and item drawings from them. They are mock-ups, not code to copy: rebuild them
as React components. If this guide and a mock-up differ, ask.

## What to copy from TrackYourLot

| Take | From | Change |
|---|---|---|
| Colours, `.raised`, `.go`, `.quiet`, `.floating`, `.field`, `.outlined`, `.skeleton`, `.toast`, `.touch`, reduced motion | `apps/web/app/globals.css` | Leave out the tour and the fabric parts |
| Page frame, sidebar, small sidebar | `factory-frame.tsx`, `page-frame.tsx`, `sidebar.tsx` | Shop in place of factory. On a phone: tabs at the bottom |
| Sliding tabs | `glide-group.tsx` | |
| Choices as buttons, never a browser dropdown | `choices.tsx` | |
| Windows, messages, "Saving", confirm | `modal.tsx`, `toast.tsx`, `busy.tsx`, `confirm.tsx`, `messages.tsx` | |
| Icons and the Lucide licence | `icon.tsx`, `icon-shapes.ts`, `lucide-license.txt` | Add the icons we need |
| Theme switch | `theme-switch.tsx` | |

Do not copy: 3D, GSAP card dragging, the tour, the faces, the garments, the TrackYourLot logo.

## The feeling

A tool someone uses 200 times a day, with one hand, while a customer waits. Quiet surfaces and big clear numbers.

**Two special ideas, and no more:**
1. **Item tiles.** Every item has a small drawn picture on a light tile, as a lot has its garment in TrackYourLot.
   People find the item by its picture before they read its name.
2. **The shutter.** The open and close screens show a real shop shutter with the shop's name painted
   above it. The owner slides it up in the morning and down at night. Nowhere else in the app has shutters,
   metal or painted letters.

## Colours

Defined once as CSS variables. Use only the names.

| Name | Dark | Light | Use |
|---|---|---|---|
| `--canvas` | `#0f1114` | `#eceff3` | Page background, sidebar |
| `--panel` | `#16191d` | `#f9fafc` | The large rounded area, the tabs |
| `--float` | `#1d2126` | `#ffffff` | The bill, windows, menus |
| `--well` | `#111317` | `#ffffff` | Text fields |
| `--col` | white at 5% | `rgb(18 28 45)` at 5% | Back of a tab group, hover |
| `--line` | white at 9% | `rgb(18 28 45)` at 11% | Thin borders |
| `--ink` | `#f0f3f7` | `#141a22` | Main text |
| `--muted` | `#a0a9b5` | `#545f6d` | Second text |
| `--accent` | `#8bb8ff` | `#0b55c4` | Selected, focus |
| `--accent-bg` | `#22314a` | `#e3ecfb` | Behind what is chosen, second buttons, icon boxes |
| `--lead` | `#14315f` | `#0c3c86` | The panel with the one number that matters |
| `--good` | `#7fd3a4` | `#17663f` | Money that came in, a drawer that is exactly right, an open shop |
| `--short` | `#f7ab4a` | `#8f4700` | Cash or stock is short, and nothing else |
| `--leave` | `#ffa59e` | `#a8201a` | "Log out", and nothing else |
| `--short-bg` | `#f7ab4a` at 13% | `#ffeccf` | Behind text about something short |

- The logo is a white bill with a torn edge and a ₹ on a blue tile. It is the same in both themes, and its small orange and
  green dots are part of the drawing. `components/logo.tsx` and `app/icon.svg` have the same drawing.
- A tapped page opens at once with its grey outline (`components/page-skeleton.tsx`), and fills in when the server answers.
  Nobody should wonder if the tap worked.
- Three buttons have their own colour, and nothing else uses it: everything that opens WhatsApp is WhatsApp green `#25d366` with dark
  text and its logo, the Google login is white or black with the four-colour G as Google asks, and "Log out" is red (`--leave`).
- The main button is blue, `#1f6fe5` to `#0e61db`, once per screen.
- The first visit follows the phone's own light or dark setting, because a shop is often bright. The switch changes it.
- Udhaar is not orange. It is normal business, so it uses `--ink`.
- "3 waiting" (bills not sent yet) is `--muted` with an icon. It is not a problem.
- The shutter is grey metal made with CSS, in both themes. The board above it is `#0e61db` with cream letters `#fff4d6`.

### What stands out

Not everything may look the same. Each thing has one look, from strong to quiet:

| Class | Look | For |
|---|---|---|
| `lead` | Dark blue panel, white number | The one number of a page: sales today, udhaar to collect, what a customer owes. At most one per page |
| `go` | Blue button | The main action |
| `second` | Light blue button | Every other action |
| `chip` | Outline, light blue when chosen | Choose one of a few |
| `card` | White, thin line | A form or a group. It cannot be pressed |
| `rows` | White card with lines | A list |
| `raised` | Like a key | Item cards on the bill, ways to pay, the theme switch |

On a computer a page with a summary and a list puts them next to each other (`split`).

## Text

| Text | Size | Weight |
|---|---|---|
| Total of the bill | 48px on a computer, 40px on a phone | 640, `font-stretch: 112%`, letter spacing -0.02em |
| Page title | 28px, 24px on a phone | the same |
| Normal text, buttons | 14px, 16px on a phone | 400, and 550 to 600 for names and amounts |
| Small text | 13px | 400. Nothing is smaller |

- Latin: **Mona Sans**. Hindi: **Anek Devanagari**, because Mona Sans has no Hindi letters. Both have a width axis.
- The painted shop name: **Yatra One** (Latin and Hindi), only on the shutter board.
- Serve the fonts from the app itself, so that they work offline.
- Text fields are at least 16px on a phone, or iPhones zoom in.
- Use `tabular-nums`. Write money in the Indian style: `₹1,020` and `₹1,00,000`. Show paise only when there are any.
- Capital letter only at the start: "Take payment", not "Take Payment".

## Shape and space

- Corners: panel 18px, bill and windows 16px, item cards 13px, buttons 12px, tags 7px.
- 8px around the page, 24px inside the panel on a computer, 16px on a phone. 8px between item cards.
- Sidebar 250px, or 70px when small. The bill at the side is 372px.

## Layout

**Phone**
- At the bottom: five tabs, Today, Bill, Items, Udhaar, More. Staff see Bill, Udhaar and More.
- The main button sits just above the tabs, where the thumb is.
- Respect the safe area of phones without a home button.

**Computer**
- Sidebar with the logo, the shop, the five pages as a list with words, Close shop, the theme (light, dark, same as the phone) and the person. Next to it the panel.
- On the Bill page, the current bill stays open at the right (372px), like the lot panel in TrackYourLot.

**Both:** the shop name, a small "Open" or "Closed", and "3 waiting" only when something is waiting.

## Screens

**First page.** One page for everyone who is not logged in. The picture of a shop (`public/shop-wide.avif`, `shop-phone.avif`) fills the screen and
a large card is at the right. On a phone the picture is above the card. In the card, in the middle: the large logo, the
tagline, "Continue with Google" (starts a shop or logs in) and "Try demo shop".

**Sign up.** One question per screen, a thin progress line, and always a way back. Large buttons, few words.

**Shutter closed.** The shop's name on the board, the date, and "Slide up to open". A normal button "Open shop" does
the same, for the keyboard and for people who cannot slide. Then: "How much cash is in the drawer?"

**Today (the dashboard, owner only).** One very large number: today's sales. Next to it the number of bills and the profit. Below it one thin
bar that shows cash, UPI and udhaar, in blue, light blue and grey, with the amounts written next to it. Then best sellers and the latest
bills. At the right: cash in the drawer and how it came about, what is running low, and who owes the most. "New bill" is the main button.
On a phone: sales, drawer, udhaar and running low, in that order.

**Bill.** Search field and a scan button at the top. Below it a grid of item cards: the picture, the name on up to
two lines, the price. Most sold first. Two cards per row at 360px, three from 420px. One tap adds one; the card
then shows its number. A loose item opens a small window with 250 g, 500 g, 1 kg, a free amount, and "for ₹20".
On a phone the button at the bottom says "3 items, ₹68" and opens the bill.

**The bill.** Name, quantity with minus and plus, amount. Then the total. The main button is "Take payment".

**Payment.** The total, very large. Cash, UPI and Udhaar as three equal raised buttons.
- Cash: "Customer gives" with ₹100, ₹200, ₹500 and exact. Below it: "Give back ₹32".
- UPI: the QR code on white, always, in both themes. The button says "Money received". Below it: "Check your UPI app
  first. RozBill can not see the payment."
- Udhaar: find or add a customer, and see what they already owe. "Part now, rest udhaar" is a small link.

**Bill done.** A tick, the amount, "Send on WhatsApp" and "New bill". It works without a click too: tapping an
item starts the next bill.

**Items.** A list with picture, name, price and stock. The chips are All, Low stock, Loose and each category in use.
  "Loose" is everything sold by kilo or litre. A new bill has the same chips without Low stock. "4 left" is orange when low.
Main button: "Add item". Second button: "Photo of supplier bill".

**Check the bill.** One card for each line of the supplier bill: the item, and under it quantity, cost of 1 and amount.
What needs a look has a thick border in the text colour and a sentence that says why ("this makes ₹150, and the bill says
₹180"). It is not orange, because nothing is short. The main button is "Add to stock".

**Udhaar.** One line at the top: "₹8,450 from 14 customers". Then the customers, highest first. A customer's page has the
balance, "Payment received", "Send reminder" and the list of changes.

**More.** Bills, Day reports, Cash in and out, Staff, Shop settings, Close shop.

**Close shop.** Step 1, count the cash. The expected amount is hidden until the count is entered, so that nobody
types the expected number. Step 2, the shutter comes down with the day on it: sales, profit, expected, counted,
the difference, best sellers. "₹50 short" is orange. "₹20 extra" is not.

## Item tiles

Simple drawings in SVG on a light tile in both themes (`linear-gradient(#f0f3f2, #cdd5d2)` with a thin dark edge).
One drawing for each kind: sack, packet, biscuits, snacks, bottle, milk, soap, shampoo, tea, oil, eggs, bread, vegetable,
sweets, stationery, medicine box, box. The owner picks a kind, and one of eight colours, or uses their own photo of the item. The app itself has no brand
logos or product photos.

## Movement

- The shutter: 0.5 seconds. The bill panel: 0.24 seconds. An added item: its number ticks up. Nothing else moves.
- No sound without asking. A short vibration when a barcode is found, where the phone allows it.
- With "reduce motion" on, nothing slides.

## Words

- Short and plain, as a shopkeeper says it. In Hindi, use everyday words: बिल, उधार, नकद, दुकान खोलें. Not book Hindi.
- Buttons say what happens: "Take payment", not "Submit".
- Errors say what to do: "This phone is offline. The bill is saved here and goes out by itself later."
- Never blame: "Cash is ₹50 short", not "You lost ₹50".

## Please avoid

- A second accent colour (the three buttons above are the only exception), purple, gradients on backgrounds, glowing edges, glass effects
- More than one `lead` panel on a page, or a row of number tiles
- Emojis, capital letters for labels, text below 13px
- Charts, except the one thin bar on Today
- Shutter or signboard decoration on the working screens

## Check a screen

Take a screenshot at 360 x 740 and at 1440 x 900, in light and dark, in English and Hindi. Compare it with
`docs/pictures/board.png` and `phone.png` of TrackYourLot: same surfaces, same corners, same text sizes?
List what differs. Then check it with the keyboard only.
