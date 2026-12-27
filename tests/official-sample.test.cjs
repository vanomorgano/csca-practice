'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(require.resolve('../session-questions.js'), 'utf8'), context);
const deck = context.window.CSCASessionQuestions.filter(q => q.source.official);
const close = (a,b) => Math.abs(a-b) < 1e-10;
test('all 20 transcriptions preserve the PDF order, source pages and published key', () => {
  assert.equal(deck.length,20);
  assert.equal(deck.map(q => 'ABCD'[q.options.indexOf(q.answer)]).join(''), 'DBDDABBCAACDDBBBDDDC');
  deck.forEach((q,i) => { assert.equal(q.source.number,i+1); assert.ok(q.source.page >= 8 && q.source.page <= 13); });
});
test('answers agree with independent calculations and alternative options are excluded', () => {
  const answer = n => deck[n-1].answer;
  // Inverse candidates must invert the function for several inputs.
  const inverses = [x=>(x+3)/2,x=>(x-3)/2,x=>(x-2)/3,x=>(x+2)/3];
  assert.deepEqual(inverses.map(f=>[-5,0,3].every(x=>close(3*f(x)-2,x))),[false,false,false,true]);
  const intervals = [x=>x<=-1||x>=3,x=>x< -1||x>=3,x=>x<=-3||x>=1,x=>x<=-3||x>1];
  assert.deepEqual(intervals.map(f=>[-5,-3,-1,0,1,2,3,5].every(x=>f(x)===(x!==-1&&(x-3)/(x+1)>=0))),[false,true,false,false]);
  assert.equal(answer(3),'√'+(3**2+1**2));
  assert.ok([-3,-1,0,2].every(c=>c**3<(c+1)**3));
  assert.equal(answer(4),'c³ < d³');
  assert.equal(2*(-1/4)**2-1,-7/8); assert.equal(answer(5),'−7/8');
  assert.equal(Math.sqrt(4+5),3); assert.equal(answer(6),'(±3; 0)');
  assert.equal(answer(7),String((10**2+1)-(9**2+1)));
  const slopes=[1/3,-1/3,6/2,-6/2]; assert.equal(slopes.indexOf(3),2);assert.equal(answer(8),deck[7].options[2]);
  assert.ok(close(Math.sin((4*Math.PI/3)/2),Math.sqrt(3)/2));assert.equal(answer(9),'√3/2');
  for(let k=-3;k<=3;k++) assert.ok(Math.abs(Math.cos(k*Math.PI+3*Math.PI/4-Math.PI/4))<1e-10);
  assert.equal(answer(10),deck[9].options[0]);
  let a=2;for(let i=2;i<=4;i++)a=1+1/a;assert.ok(close(a,8/5));assert.equal(answer(11),'8/5');
  for(const x of [-10,1,2,2.1,2.9,3,4]) assert.equal(3-x>0&&Math.log2(3-x)<0,x>2&&x<3);
  assert.equal(answer(12),'(2; 3)');assert.equal(answer(13),String((-3-1)/2-3).replace('-', '−'));
  const inequalities=[.3**-2.1>.2**-2.1,2.1**.12<2.2**.12,3.2**-1.1>3.2**-.9,.25**1.5>.25**1.4];
  assert.deepEqual(inequalities,[false,true,false,false]); assert.equal(answer(14),deck[13].options[1]);
  assert.equal(answer(15),'('+(2*-1+2)+'; '+(2*2-1)+')');
  const balls=['b','b','b','r','r'];let same=0,total=0;balls.forEach((b,i)=>balls.slice(i+1).forEach(c=>{total++;same+=Number(b===c);}));
  assert.equal(same/total,2/5);assert.equal(answer(16),'2/5');
  assert.ok(close(Math.sqrt(5-1)/Math.sqrt(5),2*Math.sqrt(5)/5)); assert.equal(answer(17),'x²/5 + y² = 1');
  // Multiply each candidate z by -2i and require exactly 3+2i.
  const zs=[[-1.5,1],[-1.5,-1],[-1,-1.5],[-1,1.5]];
  assert.deepEqual(zs.map(([re,im])=>close(2*im,3)&&close(-2*re,2)),[false,false,false,true]);
  assert.equal(answer(18),deck[17].options[3]);
  const f=x=>2*x**3-3*x**2-36*x+1;
  assert.equal(Math.max(...[-3,-2,3,4].map(f)),45);assert.equal(answer(19),'45');
  assert.equal(Math.abs(1*2-2*1+1*-1)/6,1/6);assert.equal(answer(20),'arccos(1/6)');
});
