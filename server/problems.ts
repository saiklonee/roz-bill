import type { ProblemReport } from '../lib/problem-report.ts';
import { inShop, type Member } from './db.ts';

/** At most 20 a day from one shop. More would not tell us more. */
export const saveProblem = (member: Member, report: ProblemReport) =>
  inShop(member, async (client) => {
    const { rowCount } = await client.query(
      `insert into problems (shop_id, role, page, version, message)
       select $1, $2, $3, $4, $5 where
         (select count(*) from problems where created_at > now() - interval '1 day') < 20`,
      [member.shopId, member.role, report.page, report.version, report.message],
    );
    if (!rowCount) throw new Error('Too many messages today');
  });
