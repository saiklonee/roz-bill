import { expect, test } from '@playwright/test';
import { logInAs, newPerson, openDemo } from './people';

test('only the admin sees the numbers', async ({ page, browser }, info) => {
  expect((await page.goto('/admin'))!.status()).toBe(404);
  await openDemo(page);
  expect((await page.goto('/admin'))!.status()).toBe(404);

  const other = await (await browser.newContext()).newPage();
  await logInAs(other, await newPerson());
  expect((await other.goto('/admin'))!.status()).toBe(404);

  // One address can have one person, and this test runs at two sizes.
  test.skip(info.project.name !== 'phone');
  await logInAs(page, await newPerson('admin@example.com'));
  await page.goto('/admin');
  await expect(page.getByText('Shops that joined')).toBeVisible();
  if (process.env.OUT)
    await page.screenshot({ path: `${process.env.OUT}/admin.png` });
});
