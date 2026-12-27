'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = { window: {} };
for (const name of ['session-questions.js', 'sample-prototypes.js', 'questions.js'])
  vm.runInNewContext(fs.readFileSync(require.resolve('../' + name), 'utf8'), context);
const deck = context.window.CSCAPrototypeQuestions;
const close = (a,b) => Math.abs(a-b) < 1e-8;
// Evaluate only trusted, repository-owned test expressions. No production input uses this helper.
function expression(text, values = {}) {
  let input = text.replace(/−/g,'-').replace(/²/g,'**2').replace(/³/g,'**3').replace(/\^/g,'**');
  input = input.replace(/(\d)([xy])/g,'$1*$2').replace(/\bac\b/g,'a*c').replace(/\bbd\b/g,'b*d');
  for (const [name,value] of Object.entries(values)) input = input.replace(new RegExp('\\b'+name+'\\b','g'), '('+value+')');
  input = input.replace(/√(\d+)/g,'sqrt($1)').replace(/(\d)(?=sqrt)/g,'$1*').replace(/π/g,'pi');
  assert.match(input, /^[\d\s+*/().a-z-]+$/);
  return Function('sqrt','arccos','pi','"use strict";return ('+input+');')(Math.sqrt,Math.acos,Math.PI);
}
function inIntervals(text,x) {
  return text.split('∪').some(part => {
    const s = part.trim(), [a,b] = s.slice(1,-1).split(';').map(x=>x.trim());
    const left = a.includes('∞') ? -Infinity : expression(a);
    const right = b.includes('∞') ? Infinity : expression(b);
    return (s[0]==='[' ? x>=left : x>left) && (s.at(-1)===']' ? x<=right : x<right);
  });
}
function pair(text) { return text.slice(1,-1).split(';').map(s=>expression(s.trim())); }
const operator = (a,op,b) => op==='<' ? a<b : op==='>' ? a>b : op==='≤' ? a<=b : a>=b;
function verify(question) {
  const p = question.parameters;
  const n = question.inspiredBy.number;
  const options = Array.from(question.options);
  let truths;
  switch(n) {
    case 1:
      truths = options.map(s=>[-8,-1,0,3,11].every(x=>close(p.a*expression(s.slice(4),{x})+p.b,x))); break;
    case 2: {
      const xs=[p.p-2,p.p,p.p+0.01,(p.p+p.r)/2,p.r-0.01,p.r,p.r+0.01,p.r+2];
      truths=options.map(s=>xs.every(x=>inIntervals(s,x)===(x!==p.p&&operator((x-p.r)/(x-p.p),p.op,0))));break;
    }
    case 3: {
      const distance = Math.hypot(p.q[0]-p.p[0],p.q[1]-p.p[1]);
      truths=options.map(s=>close(expression(s),distance)); break;
    }
    case 4: {
      const points=[-5,-3,-1,0,1,2,4];
      truths=options.map(s=>{
        const [left,right]=s.split('<');
        for (const a of points) for(const b of points) if(a<b)
          for(const c of points) for(const d of points) if(c<d)
            if (!(expression(left,{a,b,c,d})<expression(right,{a,b,c,d}))) return false;
        return true;
      });break;
    }
    case 5: {
      const alpha=Math.acos(p.c[0]/p.c[1]);truths=options.map(s=>close(expression(s),Math.cos(2*alpha)));break;
    }
    case 6:
      truths=options.map(s=>{
        const xy=pair(s.replace('±',''));
        return p.axis==='x' ? xy[1]===0&&close(xy[0]**2,p.A+p.B) : xy[0]===0&&close(xy[1]**2,p.A+p.B);
      });break;
    case 7: {
      const previous=p.a*(p.n-1)**2+p.b*(p.n-1), total=p.a*p.n**2+p.b*p.n;
      truths=options.map(s=>expression(s)+previous===total);break;
    }
    case 8: {
      const coefficients=s=>{
        const lhs=s.split('=')[0];const c=expression(lhs,{x:0,y:0});
        return [expression(lhs,{x:1,y:0})-c,expression(lhs,{x:0,y:1})-c,c];
      };
      truths=options.map(s=>{const [a,b,c]=coefficients(s.replace(/(\d)([xy])/g,'$1*$2'));
        return a*p.B===b*p.A&&c*p.A!==p.C*a;});break;
    }
    case 9: {
      const principal=Math.acos(p.c[0]/p.c[1]);
      const alpha=p.quadrant>2 ? 2*Math.PI-principal : principal;
      truths=options.map(s=>!s.includes('±')&&close(expression(s),Math.sin(alpha/2)));break;
    }
    case 10: {
      const poles=Array.from({length:9},(_,i)=>(i-4)*Math.PI+Math.PI/2+Math.PI/p.d);
      truths=options.map(s=>{
        const matches=s.match(/x ≠ (2?)kπ \+ (.+), k/);assert.ok(matches);
        const step=(matches[1]?2:1)*Math.PI,offset=expression(matches[2].replace(/(\d)π/g,'$1*π'));
        return poles.every(x=>close((x-offset)/step,Math.round((x-offset)/step))) &&
          [-2,-1,0,1,2].every(k=>Math.abs(Math.cos(k*step+offset-Math.PI/p.d))<1e-8);
      });break;
    }
    case 11: {
      let a=p.start;for(let i=1;i<4;i++)a=1+1/a;
      truths=options.map(s=>close(expression(s),a));break;
    }
    case 12: {
      const xs=[p.k-4,p.k-1.1,p.k-1,p.k-0.9,p.k-0.1,p.k,p.k+1];
      truths=options.map(s=>xs.every(x=>inIntervals(s,x)===(p.k-x>0&&operator(Math.log(p.k-x)/Math.log(p.base),p.op,0))));break;
    }
    case 13: {
      const value=p.c/p.a*p.t+p.d-p.c*p.b/p.a;
      truths=options.map(s=>close(expression(s),value));break;
    }
    case 14:
      truths=options.map(s=>{const [left,op,right]=s.split(/([<>])/);return operator(expression(left),op,expression(right));});break;
    case 15:
      truths=options.map(s=>pair(s).every((x,i)=>x===p.m*p.a[i]+p.b[i]));break;
    case 16: {
      const balls=Array(p.black).fill('b').concat(Array(p.white).fill('w'));let total=0,same=0;
      balls.forEach((b,i)=>balls.slice(i+1).forEach(c=>{total++;if(b===c)same++;}));
      truths=options.map(s=>close(expression(s),same/total));break;
    }
    case 17:
      truths=options.map(s=>{const matches=s.match(/x²\/(\d+) \+ y²\/(\d+) = 1/);assert.ok(matches);
        const [a,b]=matches.slice(1).map(Number);const major=p.axis==='x'?a:b,minor=p.axis==='x'?b:a;
        return major>minor && minor===p.B && close(Math.sqrt(1-minor/major),Math.sqrt(1-p.B/p.A));});break;
    case 18: {
      const real=p.u*p.u-p.v*p.v,imag=2*p.u*p.v;
      truths=options.map(s=>{const matches=s.replace(/−/g,'-').match(/^(-?[\d/]+) ([+-]) ([\d/]+)i$/);assert.ok(matches,s);
        const r=expression(matches[1]),i=expression(matches[3])*(matches[2]==='-'?-1:1);
        return close(real*r-imag*i,p.wre)&&close(real*i+imag*r,p.wim);});break;
    }
    case 19: {
      // Solve derivative coefficients independently, then check every endpoint and stationary value.
      const roots=[(-2*p.B-Math.sqrt(4*p.B*p.B-24*p.C))/12,(-2*p.B+Math.sqrt(4*p.B*p.B-24*p.C))/12];
      const f=x=>2*x**3+p.B*x*x+p.C*x+p.d;
      const best=Math.max(...[p.L,p.R,...roots.filter(x=>x>=p.L&&x<=p.R)].map(f));
      truths=options.map(s=>close(expression(s),best));break;
    }
    case 20: {
      const a=p.n1,b=p.n2;
      const cross=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
      const angle=Math.atan2(Math.hypot(...cross),Math.abs(a.reduce((sum,x,i)=>sum+x*b[i],0)));
      truths=options.map(s=>close(expression(s),angle));break;
    }
    default:assert.fail('Unknown family');
  }
  assert.equal(truths.filter(Boolean).length,1,question.id+' has ambiguous or incorrect choices: '+truths);
  assert.equal(options[truths.indexOf(true)],question.answer,question.id+' wrong answer');
}

test('60 prototypes cover all 20 sample skills and are present once in the shared bank',()=>{
  assert.equal(deck.length,60);
  for(let n=1;n<=20;n++)assert.equal(deck.filter(q=>q.inspiredBy.number===n).length,3);
  const all=context.window.CSCA.questions;
  assert.equal(all.length,1018);
  assert.equal(new Set(all.map(q=>q.id)).size,all.length);
  assert.equal(new Set(all.map(q=>q.promptEn.normalize('NFKC').toLowerCase().replace(/\s+/g,' '))).size,all.length);
  for(const q of deck) {
    assert.equal(all.filter(item=>item.id===q.id).length,1);
    assert.ok(!q.source,'author questions must not be presented as official');
    assert.ok(q.solution.length>=3&&q.theory.length>=2);
    assert.ok(q.promptEn&&q.promptRu);
    if(q.inspiredBy.number===6) {
      const p=q.parameters, other=p.axis==='x'?'y':'x';
      const equation=p.axis+'²/'+p.A+' − '+other+'²/'+p.B+' = 1';
      assert.ok(!all.some(old=>!old.prototype&&/foci/i.test(old.promptEn)&&old.promptEn.includes(equation)), 'duplicate hyperbola foci question');
    }
  }
});
for(const q of deck) test('independent calculation checks all options: '+q.id,()=>verify(q));
