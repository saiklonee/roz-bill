import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { sampleReading } from '../lib/supplier-bill.ts';
import { readBill } from '../server/read-bill.ts';

// Stands in for the service, so this test needs no key and costs nothing.
let answer: { status: number; stop: string; text: string };
let sent: Record<string, unknown>;
const service = createServer(async (request, response) => {
  let body = '';
  for await (const part of request) body += part;
  sent = JSON.parse(body);
  response.writeHead(answer.status, { 'content-type': 'application/json' });
  response.end(
    JSON.stringify({
      id: 'msg_1',
      type: 'message',
      role: 'assistant',
      model: 'claude-haiku-5-5',
      content: [{ type: 'text', text: answer.text }],
      stop_reason: answer.stop,
      stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    }),
  );
});
beforeAll(async () => {
  await new Promise<void>((done) => service.listen(0, '127.0.0.1', done));
  const { port } = service.address() as AddressInfo;
  vi.stubEnv('ANTHROPIC_BASE_URL', `http://127.0.0.1:${port}`);
  vi.stubEnv('ANTHROPIC_API_KEY', 'not-a-real-key');
});
afterAll(() => {
  vi.unstubAllEnvs();
  service.close();
});

const reading = sampleReading('hi');
const read = (changes: Partial<typeof answer> = {}) => {
  answer = {
    status: 200,
    stop: 'end_turn',
    text: JSON.stringify(reading),
    ...changes,
  };
  return readBill(Buffer.from('photo'), 'image/jpeg');
};

test('sends the photo with the fixed form, and gives the answer', async () => {
  expect(await read()).toEqual(reading);
  expect(sent).toMatchObject({
    model: 'claude-haiku-5-5',
    output_config: { format: { type: 'json_schema' } },
  });
  expect(JSON.stringify(sent.messages)).toContain(
    Buffer.from('photo').toString('base64'),
  );
});

test.each([
  ['cut off in the middle', { stop: 'max_tokens' }],
  ['cut off, so it is no JSON', { stop: 'max_tokens', text: '{"lines": [' }],
  ['refused', { stop: 'refusal', text: '' }],
  ['not in the fixed form', { text: '{"lines": "many"}' }],
])('an answer that is %s gives nothing', async (_, changes) => {
  expect(await read(changes)).toBeUndefined();
});

test('a service that does not work is an error, not an unreadable bill', async () => {
  await expect(read({ status: 529, text: 'busy' })).rejects.toThrow();
});
