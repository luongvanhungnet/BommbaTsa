import {test} from 'node:test';
import assert from 'node:assert/strict';
import {servePocketPuzzle, pocketPuzzleObject} from '../worker/pocketpuzzle.js';

test('public APK uses a fixed R2 key, streams GET and supports HEAD', async () => {
  const object = {body: new Uint8Array([1, 2, 3]), size: 3, httpEtag: '"release"'};
  const keys = [];
  const env = {APP_KIND: 'public', MEDIA: {
    get: async key => { keys.push(key); return object; },
    head: async key => { keys.push(key); return object; },
  }};
  const response = await servePocketPuzzle(new Request('https://boombatsa.win/download'), env);
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [1, 2, 3]);
  assert.match(response.headers.get('Content-Type'), /android/);
  const head = await servePocketPuzzle(new Request('https://boombatsa.win/download', {method: 'HEAD'}), env);
  assert.equal(await head.text(), '');
  assert.equal(head.headers.get('Content-Length'), '3');
  assert.deepEqual(keys, [pocketPuzzleObject, pocketPuzzleObject]);
});

test('download fails closed on admin, missing object and unsupported methods', async () => {
  const request = new Request('https://boombatsa.win/download');
  assert.equal((await servePocketPuzzle(request, {APP_KIND: 'admin'})).status, 404);
  assert.equal((await servePocketPuzzle(request, {APP_KIND: 'public'})).status, 503);
  assert.equal((await servePocketPuzzle(request, {APP_KIND: 'public', MEDIA: {get: async () => null}})).status, 404);
  assert.equal((await servePocketPuzzle(new Request(request, {method: 'POST'}), {APP_KIND: 'public'})).status, 405);
});
