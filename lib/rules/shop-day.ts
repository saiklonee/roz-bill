/**
 * The shop day runs from 4:00 to 4:00 in India, so a sale at half past midnight is still
 * part of the evening. India is 5:30 ahead of UTC all year: 5:30 - 4:00 is 90 minutes.
 */
export const shopDay = (moment: Date) =>
  new Date(moment.getTime() + 90 * 60_000).toISOString().slice(0, 10);
