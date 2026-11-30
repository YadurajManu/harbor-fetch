import test from 'node:test';
import assert from 'node:assert/strict';
import {eta,row,progressBar,bytes,detailSummary,trackerSummary} from '../bin/display.js';
test('unknown ETA and untrusted terminal names',()=>{
  assert.equal(eta(8640000),'estimating');
  const text=row({hash:'123456789',name:'\x1b[31mfixture\n',state:'metaDL',progress:0,completed:0,total_size:0,dlspeed:0,eta:8640000});
  assert.match(text,/Finding metadata/);
  assert.doesNotMatch(text,/%/);
  assert.doesNotMatch(text,/\x1b/);
});
test('transfer rows include swarm peers, speed, and meaningful states',()=>{
  const text=row({hash:'123456789',name:'Sample',state:'stalledDL',progress:0.25,completed:256,total_size:1024,dlspeed:512,eta:60,num_seeds:3,num_leechs:7});
  assert.match(text,/Waiting for peers/);
  assert.match(text,/3 seeds.*7 leechers connected/);
  assert.match(text,/512 B\/s/);
  assert.match(text,/25.0%/);
});
test('waiting rows stay still, metadata spins, and complete transfers can seed',()=>{
  const transfer = {name:'fixture',hash:'123456789',progress:0.25,state:'stalledDL',dlspeed:0};
  assert.equal(row(transfer,{animated:true,frame:1}), row(transfer,{animated:true,frame:2}));
  transfer.state = 'metaDL';
  assert.notEqual(row(transfer,{animated:true,frame:1}), row(transfer,{animated:true,frame:2}));
  assert.equal(row(transfer,{frame:1}), row(transfer,{frame:2}));
  assert.match(row({...transfer,progress:1,state:'uploading'}), /100\.0%.*Seeding/);
});
test('tracker timeout and unknown swarm counts are reported separately',()=>{
  assert.match(detailSummary({num_seeds:0,num_leechs:0,num_complete:-1}), /No connected peers.*Seed count unknown/);
  assert.match(detailSummary({num_seeds:0,num_leechs:0,num_complete:0}), /0 seeds reported in swarm/);
  const status = trackerSummary({url:'https://tracker.example/secret?token=secret',status:4,num_seeds:-1,msg:'timed out'});
  assert.match(status, /tracker\.example.*Tracker timed out.*Seed count unknown/);
  assert.doesNotMatch(status, /secret/);
  assert.match(trackerSummary({url:'** [DHT] **',status:4,msg:'Connection refused'}), /Error.*Connection refused/);
});
test('progress bar and byte formatter support static/plain output',()=>{
  assert.equal([...progressBar(0,4)].length,4);
  assert.equal([...progressBar(1,4)].length,4);
  assert.equal(bytes(1024),'1.0 KiB');
});
