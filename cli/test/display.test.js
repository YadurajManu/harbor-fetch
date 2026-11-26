import test from 'node:test';
import assert from 'node:assert/strict';
import {eta,row,progressBar,bytes} from '../bin/display.js';
test('unknown ETA and untrusted terminal names',()=>{
  assert.equal(eta(8640000),'estimating');
  const text=row({hash:'123456789',name:'\x1b[31mfixture\n',state:'metaDL',progress:0,completed:0,total_size:0,dlspeed:0,eta:8640000});
  assert.match(text,/Finding metadata/);
  assert.doesNotMatch(text,/\x1b/);
});
test('transfer rows include swarm peers, speed, and meaningful states',()=>{
  const text=row({hash:'123456789',name:'Sample',state:'stalledDL',progress:0.25,completed:256,total_size:1024,dlspeed:512,eta:60,num_seeds:3,num_leechs:7});
  assert.match(text,/Waiting for peers/);
  assert.match(text,/3 seeds · 7 peers/);
  assert.match(text,/512 B\/s/);
  assert.match(text,/25.0%/);
});
test('progress bar and byte formatter support static/plain output',()=>{
  assert.equal([...progressBar(0,4)].length,4);
  assert.equal([...progressBar(1,4)].length,4);
  assert.equal(bytes(1024),'1.0 KiB');
});
