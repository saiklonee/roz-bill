import { expect, test as base, type Page } from '@playwright/test';

export { expect };

/**
 * A fresh page comes with its grey outline first. For a moment the real page is then there twice:
 * once on the screen, and once hidden, which React removes. A person never sees the second one,
 * but a test finds it. So in every test, opening a page also waits until it is gone.
 */
export const test = base.extend<{ settledPages: void }>({
  settledPages: [
    async ({ page }, use) => {
      // All pages share these, also the page of a second person.
      const shared = Object.getPrototypeOf(page) as Page;
      const { goto, reload, waitForURL } = shared;
      const settle = (opened: Page) =>
        expect(opened.locator('div[hidden][id^="S:"]')).toHaveCount(0);
      shared.goto = async function (this: Page, ...options) {
        const response = await goto.apply(this, options);
        await settle(this);
        return response;
      };
      shared.reload = async function (this: Page, ...options) {
        const response = await reload.apply(this, options);
        await settle(this);
        return response;
      };
      shared.waitForURL = async function (this: Page, ...options) {
        await waitForURL.apply(this, options);
        await settle(this);
      };
      await use();
      Object.assign(shared, { goto, reload, waitForURL });
    },
    { auto: true },
  ],
});
