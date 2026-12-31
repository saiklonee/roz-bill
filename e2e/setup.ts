import { makeDatabase } from '../test/make-database';

export default function setup() {
  return makeDatabase('rozbill_e2e');
}
