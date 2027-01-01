// npm run measure-ai -- "D:\supplier-bills"
// Reads every photo in the folder with the same model and the same words as the app, and compares
// it with the right answer next to it: 01.jpg and 01.json. The folder must not be in Git.
import { readdir, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
// Next.js brings it along. The app itself makes photos small on the phone.
import sharp from 'sharp';
import { scoreReading, type RightBill } from '../lib/rules/score-reading.ts';
import { canReadBills, readBill } from '../server/read-bill.ts';

const folder = process.argv[2];
if (!folder) stop('Which folder? npm run measure-ai -- "D:\\supplier-bills"');
if (!canReadBills()) stop('ANTHROPIC_API_KEY is missing. See .env.example.');
if (isInGit(folder))
  stop('This folder is in Git. Real bills must stay out of it.');

const names = (await readdir(folder))
  .filter((name) => /\.(jpe?g|png|webp)$/i.test(name))
  .sort();
if (!names.length) stop('No photos in this folder.');

const totals = new Map<string, { right: number; all: number }>();
let [missed, madeUp, unreadable, failed] = [0, 0, 0, 0];

async function measure(name: string) {
  const right = JSON.parse(
    await readFile(path.join(folder!, `${path.parse(name).name}.json`), 'utf8'),
  ) as RightBill;
  const photo = await sharp(path.join(folder!, name))
    .rotate()
    .resize(1568, 1568, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer();
  const answer = await readBill(photo, 'image/jpeg');
  const read = answer?.isReadable ? answer : undefined;
  if (!read) unreadable++;
  const score = scoreReading(read, right);
  missed += score.missed;
  madeUp += score.madeUp;
  for (const { field, isRight } of score.fields) {
    const total = totals.get(field) ?? { right: 0, all: 0 };
    total.all++;
    if (isRight) total.right++;
    totals.set(field, total);
  }
  const good = score.fields.filter((one) => one.isRight).length;
  console.log(`${name}: ${good} of ${score.fields.length} fields right`);
}

// Four at a time.
const waiting = names.values();
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (const name of waiting) {
      await measure(name).catch((error: unknown) => {
        failed++;
        console.error(
          `${name}: ${error instanceof Error ? error.message : 'failed'}`,
        );
      });
    }
  }),
);

console.table(
  Object.fromEntries(
    [...totals].map(([field, { right, all }]) => [
      field,
      { right, all, percent: Math.round((100 * right) / all) },
    ]),
  ),
);
console.log(`Wrong, and not marked "please check": ${missed} fields`);
console.log(`Lines that are not on the paper: ${madeUp}`);
console.log(`Said "could not be read": ${unreadable} of ${names.length} bills`);
if (failed) stop(`Not measured, see above: ${failed} bills`);

function isInGit(place: string) {
  try {
    execFileSync('git', ['-C', place, 'rev-parse', '--git-dir'], {
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}
