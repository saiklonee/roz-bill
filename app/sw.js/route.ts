import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

// Runs once, at the end of the build. By then all files that the browser needs are there.
export const dynamic = 'force-static';

export async function GET() {
  const folder = join(process.cwd(), '.next', 'static');
  const found = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = found
    .filter((file) => file.isFile())
    .map((file) =>
      join(file.parentPath, file.name)
        .slice(folder.length)
        .replaceAll('\\', '/'),
    )
    .map((path) => `/_next/static${path}`)
    .sort();
  const version = createHash('sha256')
    .update(files.join())
    .digest('hex')
    .slice(0, 12);
  const worker = await readFile(
    join(process.cwd(), 'lib', 'service-worker.js'),
    'utf8',
  );
  return new Response(
    `const version = ${JSON.stringify(version)};\nconst files = ${JSON.stringify(files)};\n${worker}`,
    { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } },
  );
}
