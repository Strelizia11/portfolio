import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { retry, retryImport } from '../src/retry.js';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

test('a download that breaks off is asked for again, so the visitor gets it after all', async () => {
  let tries = 0;
  const got = retry(async () => { if (++tries < 3) throw new Error('connection lost'); return 'the code'; });
  await vi.runAllTimersAsync();
  expect(await got).toBe('the code');
});

test('what works at once is not asked for twice', async () => {
  const load = vi.fn(async () => 'the code');
  expect(await retry(load)).toBe('the code');
  expect(load).toHaveBeenCalledTimes(1);
});

test('what stays out of reach is given up within 20 seconds, saying why', async () => {
  const start = Date.now();
  const outcome = expect(retry(async () => { throw new Error('offline'); })).rejects.toThrow('offline');
  await vi.runAllTimersAsync();
  await outcome;
  expect(Date.now() - start).toBeLessThan(20000);
});

// Older versions of Chrome remember a failed import for as long as the page is open.
test('a script that failed to load is asked for under a new address each time', async () => {
  const file = 'https://a.test/assets/start-abc.js', asked = [];
  const broken = url => { throw new TypeError(`Failed to fetch dynamically imported module: ${url}`); };
  const loaded = retryImport(() => broken(file), async url => { asked.push(url); return asked.length < 2 ? broken(url) : '3D'; });
  await vi.advanceTimersByTimeAsync(20000);
  expect(await loaded).toBe('3D');
  expect(asked.map(url => url.split('?')[0])).toEqual([file, file]);
  expect(new Set([file, ...asked]).size).toBe(3);
});

test('where the browser does not say which file failed, the same import is tried again', async () => {
  let tries = 0;
  const loaded = retryImport(async () => { if (++tries < 3) throw new TypeError('Importing a module script failed.'); return '3D'; }); // Safari
  await vi.advanceTimersByTimeAsync(20000);
  expect(await loaded).toBe('3D');
});
