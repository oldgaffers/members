import { expect, test } from 'vitest';
import { registerServiceWorker } from '../src/rsw.mts';

test('registerServiceWorker resolves without registering a worker', async () => {
  await expect(registerServiceWorker()).resolves.toBeUndefined();
});
