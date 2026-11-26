import test from 'node:test';
import assert from 'node:assert/strict';
import {eta,row} from '../bin/display.js';
test('unknown ETA and untrusted terminal names',()=>{
  assert.equal(eta(8640000),'estimating');
  const text=row({hash:'123456789',name:'\x1b[31mfixture\n',state:'metaDL',progress:0,completed:0,total_size:0,dlspeed:0,eta:8640000});
  assert.match(text,/Finding metadata/);
  assert.doesNotMatch(text,/\x1b/);
});
