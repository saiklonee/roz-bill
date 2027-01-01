import type { Page } from '@playwright/test';
import { logInAs, newPerson, newShop, newStaff, openDay } from './people';
import { expect, test } from './test';

async function closedShop(page: Page) {
  const person = await newPerson();
  const shop = `/shop/${await newShop(person, 'Asha Stores')}`;
  await logInAs(page, person);
  return shop;
}

const shutter = (page: Page) =>
  page.getByRole('main').getByRole('button', { name: 'Open shop' });

test('the shutter goes up with a finger or the mouse, and a small pull is not enough', async ({
  page,
}) => {
  const shop = await closedShop(page);
  await page.goto(shop);
  await expect(shutter(page)).toBeVisible();
  const cash = page.getByLabel('Amount in ₹');
  const pull = async (part: number) => {
    const { x, y, width, height } = (await page
      .locator('.shutter')
      .boundingBox())!;
    const bottom = y + height - 20;
    await page.mouse.move(x + width / 2, bottom);
    await page.mouse.down();
    await page.mouse.move(x + width / 2, bottom - height * part, { steps: 5 });
    await page.mouse.up();
  };
  await pull(0.1);
  await expect(shutter(page)).toBeInViewport();
  await expect(cash).not.toBeFocused();
  // Until it is down again.
  await page.waitForTimeout(600);
  await pull(0.5);
  await expect(cash).toBeFocused();
  await expect(shutter(page)).not.toBeInViewport();
});

test('the shutter works with the keyboard, and does not move with "reduce motion"', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const shop = await closedShop(page);
  await page.goto(shop);
  await shutter(page).press('Enter');
  await expect(page.getByLabel('Amount in ₹')).toBeFocused();
  const time = await page
    .locator('.shutter')
    .evaluate((metal) => getComputedStyle(metal).transitionProperty);
  expect(time).toBe('none');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Write an amount, such as 500.')).toBeVisible();
  await page.keyboard.type('500');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Cash in the drawer')).toBeVisible();
});

test('a whole day: closed, one bill, open, cash out, close, and count again', async ({
  page,
  isMobile,
}) => {
  const shop = await closedShop(page);
  await page.goto(`${shop}/items/common`);
  await page.getByLabel('Price of Bread, in ₹').fill('45');
  await page.getByRole('button', { name: 'Add 1 item' }).click();
  await expect(page.getByRole('link', { name: /^Bread/ })).toBeVisible();

  // It asks once, and then sells.
  await page.goto(`${shop}/bill`);
  const bread = page.getByRole('button', { name: /^Bread/ });
  await bread.click();
  await expect(
    page.getByRole('dialog', { name: 'The shop is closed. Open it now?' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Only make the bill' }).click();
  await bread.click();
  if (isMobile) await page.getByRole('button', { name: '1 item ₹90' }).click();
  const bill = page.getByRole('region', { name: 'This bill' });
  await bill.getByRole('button', { name: 'Take payment' }).click();
  await bill.getByRole('button', { name: /^Cash/ }).click();
  await bill.getByRole('button', { name: 'Cash received' }).click();
  await expect(bill.getByText(/paid in cash/)).toBeVisible();
  await expect(page.getByText(/waiting$/)).toHaveCount(0);

  await openDay(page, shop, '500');
  await expect(page.getByText('₹590')).toBeVisible();
  await expect(page.getByText('Profit without 1 item')).toBeVisible();

  await page.goto(`${shop}/more/cash`);
  await page.getByText('Paid a supplier').click();
  await page.getByLabel('Amount in ₹').fill('200');
  await page.getByLabel('A few words').fill('Milk');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('− ₹200')).toBeVisible();
  await expect(page.getByText(/waiting$/)).toHaveCount(0);

  await page.goto(`${shop}/close`);
  await page.getByLabel('Amount in ₹').fill('340');
  // Nobody sees the expected amount before the count.
  await expect(page.getByText('₹390')).toHaveCount(0);
  await page
    .getByRole('main')
    .getByRole('button', { name: 'Close shop' })
    .click();
  await expect(page.getByText('₹390')).toBeVisible();
  await expect(page.getByText('₹50 short')).toBeVisible();
  await page.getByRole('button', { name: 'Count again' }).click();
  await page.getByLabel('Amount in ₹').fill('410');
  await page
    .getByRole('main')
    .getByRole('button', { name: 'Close shop' })
    .click();
  await expect(page.getByText('₹20 extra')).toBeVisible();

  await page.goto(`${shop}/more/days`);
  await page.getByRole('main').getByRole('link', { name: /₹90/ }).click();
  await expect(page.getByText('₹20 extra')).toBeVisible();
  await expect(page.getByText('Paid a supplier, Milk')).toBeVisible();
});

test('Today shows the opening cash, also when its page was made before the server had it', async ({
  page,
}) => {
  const shop = await closedShop(page);
  await page.goto(`${shop}/open`);
  // The opening waits until the page Today was made, and the page waits until the opening is sent.
  let pageIsMade = () => {};
  const made = new Promise<void>((done) => (pageIsMade = done));
  let isSent = () => {};
  const sent = new Promise<void>((done) => (isSent = done));
  let isShown = () => {};
  const shown = new Promise<void>((done) => (isShown = done));
  let isFirst = true;
  await page.route('**/api/sync', async (route) => {
    await made;
    await route.continue();
    await page.waitForResponse('**/api/sync');
    isSent();
  });
  await page.route(
    (url) => url.pathname === shop,
    async (route) => {
      if (!isFirst || !route.request().headers()['rsc'])
        return route.continue();
      isFirst = false;
      const response = await route.fetch();
      pageIsMade();
      await sent;
      await new Promise((done) => setTimeout(done, 300));
      await route.fulfill({ response });
      isShown();
    },
  );
  await shutter(page).click();
  await page.getByLabel('Amount in ₹').fill('500');
  await page.getByRole('button', { name: 'Start the day' }).click();
  // The old page has come, so it is not enough that the number was there before it.
  await shown;
  await expect(page.getByText('Cash in the drawer')).toBeVisible();
  await expect(page.getByText('₹500').first()).toBeVisible();
  expect(isFirst).toBe(false);
});

test('staff can open the shop, and see no page of the owner', async ({
  page,
}) => {
  // A shop of its own: the test on the other screen size opens its shop at the same time.
  const shopId = await newShop(await newPerson(), 'Asha Stores');
  await logInAs(page, await newStaff(shopId));
  const shop = `/shop/${shopId}`;
  for (const path of ['', '/close', '/more/cash', '/more/days']) {
    await page.goto(shop + path);
    await expect(page, path).toHaveURL(`${shop}/bill`);
  }
  await page.goto(`${shop}/more`);
  await expect(page.getByText('Day reports')).toHaveCount(0);
  await expect(page.getByText('Close shop')).toHaveCount(0);
  await openDay(page, shop, '100');
  await expect(page).toHaveURL(`${shop}/bill`);
});

test('the owner is asked about a day that was never closed', async ({
  page,
}) => {
  const shop = await closedShop(page);
  await openDay(page, shop, '100');
  // Two days later.
  await page.clock.setFixedTime(new Date(Date.now() + 48 * 60 * 60 * 1000));
  await page.goto(`${shop}/open`);
  await shutter(page).click();
  await expect(page.getByText(/was not closed$/)).toBeVisible();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByLabel('Amount in ₹')).toBeVisible();
});
