import { expect, test } from '@playwright/test';
import { logInAs, newPerson, newShop, openDemo } from './people';

test('a loose item in a category of its own, and the buttons that find it', async ({
  page,
}) => {
  const owner = await newPerson();
  const shop = `/shop/${await newShop(owner, 'Asha Stores')}`;
  await logInAs(page, owner);

  async function add(name: string, price: string, loose: boolean) {
    await page.goto(`${shop}/items/new`);
    await page.getByLabel('Name', { exact: true }).fill(name);
    if (loose) await page.getByText('Loose, by kilo').click();
    await page.getByLabel(/^Price in ₹/).fill(price);
  }
  await add('Kolam rice', '52', true);
  await page.getByText('New category', { exact: true }).click();
  await page.getByLabel('Name of the new category').fill('Rice sacks');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('link', { name: /^Kolam rice/ })).toBeVisible();

  // Written in another way, it is still the same category.
  await add('Ponni rice', '60', true);
  await page.getByText('New category', { exact: true }).click();
  await page.getByLabel('Name of the new category').fill('rice SACKS');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('link', { name: /^Ponni rice/ })).toBeVisible();

  await add('Bath soap', '38', false);
  await page.getByText('Soap and cleaning', { exact: true }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('link', { name: /^Bath soap/ })).toBeVisible();

  const groups = page.getByRole('group', { name: 'Category' });
  await expect(groups.getByRole('button')).toHaveText([
    'All',
    'Low stock 0',
    'Loose',
    'Rice sacks',
    'Soap and cleaning',
  ]);
  await groups.getByRole('button', { name: 'Rice sacks' }).click();
  await expect(page.getByRole('link', { name: /rice/ })).toHaveCount(2);
  await expect(page.getByRole('link', { name: /^Bath soap/ })).toHaveCount(0);

  await page.goto(`${shop}/bill`);
  const soap = page.getByRole('button', { name: /Bath soap/ });
  await expect(soap).toBeVisible();
  await groups.getByRole('button', { name: 'Loose' }).click();
  await expect(soap).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Kolam rice/ })).toBeVisible();
  // Typing looks in all items.
  await page.getByRole('searchbox').fill('soap');
  await expect(soap).toBeVisible();
});

test('from Today to a bill, to what is low, and to the drawer', async ({
  page,
}, info) => {
  const shop = await openDemo(page);
  await expect(page.getByText('Started with')).toBeVisible({
    visible: info.project.name !== 'phone',
  });
  if (info.project.name === 'phone') {
    await page.getByRole('button', { name: 'How it came about' }).click();
    await expect(page.getByText('Started with')).toBeVisible();
  }
  await page.getByRole('link', { name: 'Running low' }).click();
  await expect(page).toHaveURL(/items\?low/);
  await expect(
    page.getByRole('button', { name: /^Low stock/ }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.goto(shop);
  const bill = page.getByRole('link', { name: /^[A-Z]-\d+/ }).first();
  const number = (await bill.innerText()).split('\n')[0]!;
  await bill.click();
  await expect(
    page.getByRole('dialog', { name: `Bill ${number}` }),
  ).toBeVisible();
});
