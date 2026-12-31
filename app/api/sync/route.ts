import { syncSchema, type SyncAnswer } from '../../../lib/operations';
import { runOperation } from '../../../server/operations';
import { apiMember } from '../../../server/person';
import { ownsDevice } from '../../../server/phone';

/** Takes the operations of a phone, in order, each in its own transaction. */
export async function POST(request: Request) {
  const sent = syncSchema.safeParse(await request.json().catch(() => null));
  if (!sent.success) return new Response(null, { status: 400 });
  const { shopId, deviceId, operations } = sent.data;
  const member = await apiMember(shopId);
  if (member instanceof Response) return member;
  if (!(await ownsDevice(member, deviceId))) {
    return new Response(null, { status: 403 });
  }

  const answers: SyncAnswer[] = [];
  for (const operation of operations) {
    try {
      answers.push(await runOperation(member, deviceId, operation));
    } catch (error) {
      // Only the message: the rest of the error can have a customer in it.
      console.error('sync:', error instanceof Error && error.message);
      // The ones without an answer stay on the phone, and it tries again.
      if (answers.length === 0) return new Response(null, { status: 500 });
      break;
    }
  }
  return Response.json(answers);
}
