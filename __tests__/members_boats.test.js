
import { expect, test } from 'vitest'
import membersBoats from '../src/lib/members_boats';

test('mb', async () => {
  expect(membersBoats).toBeDefined();
  expect(membersBoats()).toEqual([]);

  const boats = [
    { id: 1, owners: [10] },
    { id: 2, owners: [] },
    { id: 3, owners: [99] },
  ];
  const members = [{ id: 10, name: 'Ada' }];

  expect(membersBoats(boats, members)).toEqual([
    { id: 1, owners: [{ id: 10, name: 'Ada' }] },
  ]);
});
