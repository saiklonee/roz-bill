import type { Page, Request } from '@playwright/test';
import {
  logInAs,
  newPerson,
  newShop,
  newStaff,
  openDay,
  sql,
  udhaarShop,
} from './people';
import { expect, test } from './test';

test('the owner invites someone, who joins once, makes bills, and is removed', async ({
  page,
  browser,
}) => {
  const owner = await newPerson();
  const shop = `/shop/${await newShop(owner, 'Asha Stores')}`;
  await logInAs(page, owner);
  await page.goto(`${shop}/more`);
  await page.getByRole('main').getByRole('link', { name: 'Staff' }).click();
  await expect(page.getByText('Nobody works here yet')).toBeVisible();
  await page.getByRole('button', { name: 'Make a link' }).click();
  const link = await page.getByText(/\/join\/[\w-]{43}$/).innerText();
  const whatsApp = await page
    .getByRole('link', { name: 'Open WhatsApp' })
    .getAttribute('href');
  expect(decodeURIComponent(whatsApp!)).toContain(link);

  const helper = await (await browser.newContext()).newPage();
  await helper.goto(link);
  await expect(
    helper.getByRole('heading', { name: 'Work in Asha Stores' }),
  ).toBeVisible();
  await expect(
    helper.getByRole('button', { name: 'Continue with Google' }),
  ).toBeVisible();
  await logInAs(helper, await newPerson());
  await helper.reload();
  await helper.getByLabel('Your name').fill('Ravi');
  await helper.getByRole('button', { name: 'Join the shop' }).click();
  await expect(helper).toHaveURL(`${shop}/bill`);
  const tabs = helper
    .getByRole('navigation', { name: 'Main' })
    .filter({ visible: true })
    .getByRole('link', { name: /^(Today|Bill|Items|Udhaar|More)$/ });
  await expect(tabs).toHaveText(['Bill', 'Udhaar', 'More']);

  const late = await (await browser.newContext()).newPage();
  await logInAs(late, await newPerson());
  await late.goto(link);
  await expect(late.getByText('does not work any more')).toBeVisible();

  await page.reload();
  const limit = page.getByLabel('Most discount staff can give');
  await limit.fill('101');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('from 0 to 100')).toBeVisible();
  await limit.fill('10');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Remove Ravi' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Remove', exact: true })
    .click();
  await expect(page.getByText('Nobody works here yet')).toBeVisible();
  expect((await helper.goto(`${shop}/bill`))!.status()).toBe(404);
});

/** Costs and profit that no other number looks like. The rice costs ₹88,888. */
const secret = /7777777|77,?777\.77|1111023|11,?110\.23/;

test('no answer of the server gives staff a cost or a profit', async ({
  page,
  browser,
}) => {
  test.slow();
  const { shop, shopId, customerId, deviceId } = await udhaarShop(page, 88888);
  await sql(
    `insert into item_costs (item_id, shop_id, cost_paise)
     select id, shop_id, 7777777 from items where shop_id = $1`,
    [shopId],
  );
  await sql(
    `insert into bill_item_costs (shop_id, bill_item_id, cost_paise)
     select shop_id, id, 7777777 from bill_items where shop_id = $1`,
    [shopId],
  );
  const [item] = await sql('select id from items where shop_id = $1', [shopId]);
  const today = new Date().toLocaleDateString('en-CA', {
    timeZone: 'Asia/Kolkata',
  });
  const paths = [
    '',
    '/bill',
    '/close',
    '/items',
    '/items/common',
    '/items/new',
    `/items/${item.id}`,
    '/more',
    '/more/bills',
    '/more/cash',
    '/more/days',
    `/more/days/${today}`,
    '/more/settings',
    '/more/staff',
    '/open',
    '/udhaar',
    `/udhaar/${customerId}`,
  ];

  /** The addresses whose answers have a cost or profit in them. */
  async function visitAll(who: Page) {
    const found: string[] = [];
    const reading: Promise<void>[] = [];
    let answers = 0;
    who.on('response', (response) => {
      if (/\/_next\/static\//.test(response.url())) return;
      reading.push(
        response.text().then(
          (text) => {
            answers++;
            if (secret.test(text)) found.push(response.url());
          },
          // An answer without a body, such as a redirect.
          () => {},
        ),
      );
    });
    for (const path of paths) {
      await who.goto(shop + path, { waitUntil: 'networkidle' });
      if (secret.test(await who.locator('body').innerText())) found.push(path);
    }
    for (const path of [
      `/phone?device=${deviceId}`,
      `/phone?device=${crypto.randomUUID()}`,
      ...['bills', 'bill-items', 'items', 'udhaar'].map(
        (name) => `/download/${name}`,
      ),
    ]) {
      const response = await who.request.get(`/api/shop/${shopId}${path}`);
      if (secret.test(await response.text())) found.push(path);
      if (path.startsWith('/download')) found.push(`${response.status()}`);
    }
    await Promise.all(reading);
    expect(answers).toBeGreaterThan(paths.length);
    return found;
  }

  // The owner does get them, so this test would notice.
  const forOwner = await visitAll(page);
  expect(forOwner).toContain('');
  expect(forOwner).toContain(`/items/${item.id}`);
  expect(forOwner).toContain('/download/items');

  const helper = await (await browser.newContext()).newPage();
  await logInAs(helper, await newStaff(shopId));
  expect(await visitAll(helper)).toEqual(['404', '404', '404', '404']);
});

test('the server refuses staff every action of the owner', async ({
  page,
  browser,
}) => {
  test.slow();
  const { shop, shopId } = await udhaarShop(page, 100);
  const helperId = await newStaff(shopId);
  await sql('update items set counts_stock = true where shop_id = $1', [
    shopId,
  ]);
  const [item] = await sql('select id from items where shop_id = $1', [shopId]);
  await openDay(page, shop, '100');

  // Catches what the page of the owner would send. Nothing of it arrives.
  const caught: Request[] = [];
  await page.route('**/*', (route, request) => {
    if (!request.headers()['next-action']) return route.fallback();
    caught.push(request);
    return route.abort();
  });
  const button = (name: string | RegExp) => page.getByRole('button', { name });
  const nextAction = async (name: string, work: () => Promise<unknown>) => {
    const before = caught.length;
    await work();
    await expect.poll(() => caught.length, name).toBeGreaterThan(before);
  };
  const steps: [string, string, () => Promise<unknown>][] = [
    ['save the shop', '/more/settings', () => button('Save').first().click()],
    [
      'delete the shop',
      '/more/settings',
      async () => {
        await button('Delete my shop').click();
        await page.getByLabel('Type Asha Stores').fill('Asha Stores');
        await button('Delete for ever').click();
      },
    ],
    ['invite', '/more/staff', () => button('Make a link').click()],
    ['discount', '/more/staff', () => button('Save').click()],
    [
      'remove staff',
      '/more/staff',
      async () => {
        await button('Remove Ravi').click();
        await page
          .getByRole('dialog')
          .getByRole('button', { name: 'Remove', exact: true })
          .click();
      },
    ],
    [
      'save an item',
      `/items/${item.id}`,
      async () => {
        await button('Change item').click();
        await button(/^Save$/).click();
      },
    ],
    [
      'take off an item',
      `/items/${item.id}`,
      async () => {
        await button('Take this item off').click();
        await page
          .getByRole('dialog')
          .getByRole('button', { name: 'Take this item off' })
          .click();
      },
    ],
    [
      'correct the stock',
      `/items/${item.id}`,
      async () => {
        await button('Correct the stock').click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('textbox').first().fill('5');
        await dialog.getByRole('button', { name: 'Save' }).click();
      },
    ],
    [
      'add common items',
      '/items/common',
      async () => {
        await page.getByLabel('Price of Bread, in ₹').fill('45');
        await button('Add 1 item').click();
      },
    ],
    [
      'close the day',
      '/close',
      async () => {
        await page.getByLabel('Amount in ₹').fill('100');
        await page
          .getByRole('main')
          .getByRole('button', { name: 'Close shop' })
          .click();
      },
    ],
  ];
  for (const [name, path, work] of steps) {
    await page.goto(shop + path);
    await nextAction(name, work);
  }
  // One of each: every action has an id of its own.
  expect(new Set(caught.map((one) => one.headers()['next-action'])).size).toBe(
    steps.length,
  );

  const state = () =>
    sql(
      `select (select json_agg(s) from shops s where s.id = $1) as shop,
         (select json_agg(i order by i.id) from items i where i.shop_id = $1) as items,
         (select json_agg(m order by m.user_id) from shop_members m where m.shop_id = $1) as people,
         (select count(*) from invites where shop_id = $1) as invites,
         (select count(*) from stock_movements where shop_id = $1) as stock,
         (select count(*) from day_closes where shop_id = $1) as closes`,
      [shopId],
    );
  const before = await state();
  const send = (who: Page, request: Request) =>
    who.request.post(request.url(), {
      data: request.postDataBuffer()!,
      headers: Object.fromEntries(
        Object.entries(request.headers()).filter(
          ([name]) => name.startsWith('next-') || name === 'content-type',
        ),
      ),
      maxRedirects: 0,
    });

  const helper = await (await browser.newContext()).newPage();
  await logInAs(helper, helperId);
  for (const request of caught) await send(helper, request);
  expect(await state()).toEqual(before);

  // The same requests do work for the owner, so they were not refused for another reason.
  for (const request of caught.slice(2, 5)) await send(page, request);
  const [after] = await state();
  expect(after.invites).toBe(1);
  expect(
    after.people.find((one: { user_id: string }) => one.user_id === helperId)
      .removed_at,
  ).not.toBeNull();
});

test('"Something wrong?" sends the page without saying whose it was', async ({
  page,
}) => {
  const { shop, shopId, customerId } = await udhaarShop(page, 100);
  await page.goto(`${shop}/udhaar/${customerId}`);
  await page
    .getByRole('navigation')
    .filter({ visible: true })
    .getByRole('link', { name: 'More' })
    .click();
  await page.getByRole('button', { name: 'Something wrong?' }).click();
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByText('Write what happened.')).toBeVisible();
  await page.getByLabel('What happened?').fill('The total looks wrong');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByText('Sent. Thank you.')).toBeVisible();
  expect(
    await sql(
      'select page, role, version, message from problems where shop_id = $1',
      [shopId],
    ),
  ).toEqual([
    {
      page: '/shop/id/udhaar/id',
      role: 'owner',
      version: 'local',
      message: 'The total looks wrong',
    },
  ]);
});
