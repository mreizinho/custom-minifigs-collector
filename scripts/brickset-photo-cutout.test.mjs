import test from 'node:test';
import assert from 'node:assert/strict';
import { removeEdgeBackground } from '../brickset-photo-cutout.mjs';

test('removes edge-connected white and preserves enclosed white and pale plastic', () => {
  const white = [255, 255, 255, 255];
  const dark = [40, 40, 40, 255];
  const pale = [249, 242, 228, 255];
  const data = new Uint8ClampedArray([
    white, white, white, white, white,
    white, dark, dark, dark, white,
    white, dark, white, dark, pale,
    white, dark, dark, dark, white,
    white, white, white, white, white
  ].flat());
  assert.equal(removeEdgeBackground({ data, width: 5, height: 5 }), true);
  assert.equal(data[3], 0);
  assert.deepEqual([...data.slice(48, 52)], white);
  assert.deepEqual([...data.slice(56, 60)], pale);
});
