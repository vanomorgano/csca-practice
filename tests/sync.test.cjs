'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto, createHash } = require('node:crypto');
const dailyPlans = require('../daily-plan.js');
const source = fs.readFileSync(require.resolve('../sync.js'), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));
async function settle() { for (let i=0;i<20;i++) await tick(); }
function harness({ revision = 1, baseline = 1, sockets = false, signedOut = false, initial = {}, search = '' } = {}) {
  const values = new Map(), events = {}, elements = {}, requests = [], timers = [], emitted = [], intervals = [];
  const put = (k,v) => values.set(k, JSON.stringify(v));
  const get = k => values.has(k) ? JSON.parse(values.get(k)) : null;
  const auth = { user: { id:'user-1', email:'test@example.com' }, access_token:'access', refresh_token:'refresh', expires_at: 9999999999 };
  put('cscaCloudAuthV1', auth);
  put('cscaStats', { done: 3 });
  if (baseline) put('cscaCloudBaselineV1', { user:'user-1', revision:baseline, hash:'old' });
  if (signedOut) values.delete('cscaCloudAuthV1');
  for (const [key,value] of Object.entries(initial)) put(key,value);
  const connections = [];
  class TestSocket {
    constructor(url) { this.url=url; this.readyState=0; this.sent=[]; connections.push(this); }
    open() { this.readyState=1; this.onopen?.(); }
    send(data) { this.sent.push(JSON.parse(data)); }
    receive(data) { this.onmessage?.({data:JSON.stringify(data)}); }
    close() { this.readyState=3; this.onclose?.(); }
  }
  let row = revision ? { revision, data:{ format:1, values:{ cscaStats:JSON.stringify({done:9}) } } } : null;
  const element = id => elements[id] ||= { hidden:false, textContent:'', value:'test@example.com',
    querySelector: () => ({ disabled:false }), addEventListener(type, fn) { this[type] = fn; } };
  const ctx = {
    window: { CSCADailyPlan:dailyPlans, CSCA_SYNC_CONFIG:{url:'https://example.supabase.co',publishableKey:'public'},
      addEventListener(type,fn) { events[type] = fn; }, dispatchEvent(event) { emitted.push(event.type); events[event.type]?.(event); } },
    document: { visibilityState:'visible', querySelector:() => null, getElementById:element, addEventListener(type,fn) { events[type] = fn; }, dispatchEvent(event) { emitted.push(event.type); events[event.type]?.(event); } },
    localStorage: { getItem:k => values.get(k) ?? null, setItem:(k,v) => values.set(k,String(v)), removeItem:k => values.delete(k) },
    navigator: { onLine:true }, location:{ hash:'', origin:'https://example.com', pathname:'/csca-practice/', search, assign(url) { events.destination = url; }, reload() { events.reloaded = true; } },
    history:{replaceState(){}}, crypto:{
      getRandomValues: webcrypto.getRandomValues.bind(webcrypto),
      subtle:{digest:async (algorithm, bytes) => {
        assert.equal(algorithm,'SHA-256');
        return Uint8Array.from(createHash('sha256').update(bytes).digest()).buffer;
      }}
    }, TextEncoder, URL, URLSearchParams, Date, AbortController, btoa,
    CustomEvent: class { constructor(type, options={}) { this.type=type; this.detail=options.detail; } },
    confirm:() => true,
    setTimeout:(fn,delay) => { fn.delay=delay; timers.push(fn); return timers.length; },
    clearTimeout(id){ if (timers[id-1]) timers[id-1].cancelled=true; },
    setInterval(fn,delay){ intervals.push({fn,delay}); return intervals.length; }, clearInterval(id){ if(intervals[id-1]) intervals[id-1].cancelled=true; },
    fetch: async (url, opts={}) => {
      requests.push({url,method:opts.method || 'GET',body:opts.body});
      let result;
      if (!opts.method) result = row ? [url.includes('select=revision&') ? {revision:row.revision} : row] : [];
      else if (opts.method === 'PATCH') {
        if (!row || !url.includes('revision=eq.' + row.revision)) result = [];
        else { row = JSON.parse(opts.body); result = [row]; }
      } else if (opts.method === 'POST' && url.includes('/rest/')) {
        row = JSON.parse(opts.body); result = [row];
      } else result = {};
      return { ok:true, text:async () => JSON.stringify(result) };
    }
  };
  if (sockets) ctx.WebSocket = TestSocket;
  vm.runInNewContext(source,ctx);
  return { events, element, get, put, requests, timers, emitted, intervals, connections, ctx, get row() {return row;}, set row(v) {row=v;} };
}
test('first login never overwrites existing cloud without a choice', async () => {
  const h=harness({baseline:0}); await h.events.DOMContentLoaded(); await settle();
  assert.equal(h.requests.filter(r => r.method !== 'GET').length,0);
  assert.match(h.element('cloudStatus').textContent,/Объедини/);
});
test('first login creates cloud copy when it does not exist', async () => {
  const h=harness({revision:0,baseline:0}); await h.events.DOMContentLoaded(); await settle();
  assert.equal(h.row.revision,1);
  assert.equal(h.get('cscaCloudBaselineV1').user,'user-1');
});
test('first login on an empty device downloads the existing cloud copy', async () => {
  const h=harness({baseline:0}); h.put('cscaStats',{done:0});
  await h.events.DOMContentLoaded(); await settle();
  assert.equal(h.events.reloaded,undefined);
  assert.equal(h.get('cscaStats').done,9);
  assert.equal(h.get('cscaCloudBaselineV1').revision,1);
  assert.ok(h.emitted.includes('csca-cloud-applied'));
});
test('explicit merge keeps both independent counters and backups', async () => {
  const h=harness({baseline:0}); await h.events.DOMContentLoaded(); await settle();
  h.element('cloudMerge').click(); await settle();
  assert.equal(JSON.parse(h.get('cscaCloudPendingV1').data.values.cscaStats).done,12);
  assert.ok(h.get('cscaCloudMergeBackupV1').local);
  assert.ok(h.get('cscaCloudMergeBackupV1').cloud);
});
test('a different account cannot automatically receive local progress', async () => {
  const h=harness({revision:0,baseline:0}); h.put('cscaCloudOwnerV1','other-user');
  await h.events.DOMContentLoaded(); await settle();
  assert.equal(h.row,null);
  assert.match(h.element('cloudStatus').textContent,/другого аккаунта/);
  assert.equal(h.element('cloudUpload').disabled,true);
  h.element('cloudUpload').click(); await settle();
  assert.equal(h.row,null);
});
test('a remote revision conflict never automatically overwrites cloud', async () => {
  const h=harness({revision:2,baseline:1}); await h.events.DOMContentLoaded(); await settle();
  assert.equal(h.row.revision,2);
  assert.equal(h.requests.filter(r => r.method === 'PATCH').length,0);
  assert.match(h.element('cloudStatus').textContent,/изменения/);
});
test('local edits upload with a revision check when cloud is unchanged', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  assert.equal(h.row.revision,2);
  assert.ok(h.requests.some(r => r.method === 'PATCH' && r.url.includes('revision=eq.1')));
  assert.equal(h.get('cscaCloudBaselineV1').revision,2);
});
test('download saves a backup before staging a replacement', async () => {
  const h=harness({baseline:0}); await h.events.DOMContentLoaded(); await settle();
  h.element('cloudDownload').click(); await settle();
  assert.equal(h.get('cscaCloudBackupV1').values.cscaStats,JSON.stringify({done:3}));
  assert.equal(h.get('cscaCloudPendingV1').data.values.cscaStats,JSON.stringify({done:9}));
  assert.deepEqual(h.get('cscaStats'),{done:3});
  assert.equal(h.events.reloaded,true);
});
test('explicit upload uses the latest cloud revision', async () => {
  const h=harness({revision:3,baseline:1}); await h.events.DOMContentLoaded(); await settle();
  h.element('cloudUpload').click(); await settle();
  assert.equal(h.row.revision,4);
  assert.ok(h.requests.some(r => r.method === 'PATCH' && r.url.includes('revision=eq.3')));
  const patch = h.requests.find(r => r.method === 'PATCH');
  assert.deepEqual(Object.keys(JSON.parse(patch.body)).sort(), ['data','revision']);
});
test('cloud JSON field order does not change the progress fingerprint', async () => {
  const h=harness({baseline:0}); await h.events.DOMContentLoaded(); await settle();
  h.element('cloudUpload').click(); await settle();
  const originalHash=h.get('cscaCloudBaselineV1').hash;
  h.row={ ...h.row, data:{ values:Object.fromEntries(Object.entries(h.row.data.values).reverse()), format:1 } };
  h.element('cloudDownload').click(); await settle();
  assert.equal(h.get('cscaCloudPendingV1').baseline.hash,originalHash);
});
test('Google login uses the project and returns to the application', async () => {
  const h=harness({baseline:0}); await h.events.DOMContentLoaded(); await settle();
  await h.element('cloudGoogle').click();
  const url=new URL(h.events.destination);
  assert.equal(url.origin,'https://example.supabase.co');
  assert.equal(url.pathname,'/auth/v1/authorize');
  assert.equal(url.searchParams.get('provider'),'google');
  assert.equal(url.searchParams.get('redirect_to'),'https://example.com/csca-practice/');
  assert.equal(url.searchParams.get('code_challenge_method'),'s256');
  const proof=h.get('cscaCloudPkceV1');
  assert.ok(proof.verifier.length >= 43);
  assert.equal(url.searchParams.get('code_challenge'),createHash('sha256').update(proof.verifier).digest('base64url'));
});

test('a remote answer downloads automatically despite a changed device session', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  const revision=h.row.revision;
  h.put('cscaActiveSession',{ index:2 });
  h.row={revision:revision+1,data:{...h.row.data,values:{...h.row.data.values,cscaStats:JSON.stringify({done:28})}}};
  h.events.online(); await settle();
  assert.equal(h.events.reloaded,undefined);
  assert.equal(h.get('cscaStats').done,28);
  assert.equal(h.get('cscaActiveSession').index,2);
  assert.ok(h.get('cscaCloudBaselineV1').sharedHash);
  assert.ok(h.emitted.includes('csca-cloud-applied'));
});

test('device-only changes do not upload another cloud revision', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  const revision=h.row.revision;
  h.put('cscaActiveSession',{index:2});
  h.events.online(); await settle();
  assert.equal(h.row.revision,revision);
});

const plan = (completed = [], changes = {}) => ({
  date:'2026-12-26', completed, plan:{focusTopicId:'sets',practiceTopicId:'sequences',
    reviewIds:['q2','q1'],wordDeck:'general',...changes}
});
test('a completed daily task reaches another device without replacing its other data', async () => {
  const phone=harness(); await phone.events.DOMContentLoaded(); await settle();
  phone.put('cscaDailyPlan',plan(['review']));
  phone.events['csca-progress-saved']({detail:'cscaDailyPlan'});
  phone.timers.findLast(t=>t.delay===1000&&!t.cancelled)(); await settle();
  assert.deepEqual(JSON.parse(phone.row.data.values.cscaDailyPlan).completed,['review']);
  const tablet=harness({baseline:0,initial:{cscaStats:phone.get('cscaStats'),cscaDailyPlan:plan()}});
  tablet.row=structuredClone(phone.row);
  await tablet.events.DOMContentLoaded(); await settle();
  assert.deepEqual(tablet.get('cscaDailyPlan').completed,['review']);
  assert.ok(tablet.emitted.includes('csca-daily-plan-applied'));
  assert.deepEqual(tablet.get('cscaStats'),phone.get('cscaStats'));
});

test('different daily plans never mark an unrelated task complete', () => {
  const local=plan(['focus'],{focusTopicId:'sets'});
  const cloud=plan(['focus','practice'],{focusTopicId:'trig',practiceTopicId:'vectors'});
  const merged=dailyPlans.merge(local,cloud);
  assert.deepEqual(merged.completed,['focus','practice']);
  assert.equal(merged.plan.focusTopicId,'trig');
  assert.ok(merged.completionKeys.focus.includes(dailyPlans.taskKey(local,'focus')));
  const again=dailyPlans.merge(plan(['focus']),merged);
  assert.ok(again.completionKeys.focus.includes(dailyPlans.taskKey(local,'focus')));
  assert.equal(again.plan.focusTopicId,'trig');
});

test('completed work on different tasks is visible even when the plans differ', () => {
  const merged=dailyPlans.merge(plan(['review'],{reviewIds:['q1']}),
    plan(['focus'],{reviewIds:['q3'],focusTopicId:'trig'}));
  assert.deepEqual(merged.completed,['review','focus']);
  assert.deepEqual(merged.plan.reviewIds,['q1']);
  assert.equal(merged.plan.focusTopicId,'trig');
  assert.deepEqual(dailyPlans.merge(merged,merged).completed,merged.completed);
});

test('same-plan completions combine, while resets and new days stay separate', () => {
  const merged=dailyPlans.merge(plan(['review']),plan(['focus'],{reviewIds:['q1','q2']}));
  assert.deepEqual(merged.completed,['review','focus']);
  const reset={...plan(),resetAt:123};
  assert.deepEqual(dailyPlans.merge(reset,plan(['review'])).completed,[]);
  assert.equal(dailyPlans.merge({...plan(),date:'2026-12-9'},plan()).date,'2026-12-26');
  assert.equal(dailyPlans.valid({...plan(),date:'2026-02-31'}),false);
});

test('a remote daily plan waits until the training screen closes', async () => {
  const h=harness({initial:{cscaDailyPlan:plan()}}); await h.events.DOMContentLoaded(); await settle();
  const cloud=plan(['review']);
  h.row={revision:h.row.revision+1,data:{...h.row.data,values:{...h.row.data.values,cscaDailyPlan:JSON.stringify(cloud)}}};
  let training=true;
  h.ctx.document.querySelector=selector=>training && selector.includes('#practiceView') ? {} : null;
  h.events['csca-view-active'](); h.events.online(); await settle();
  assert.deepEqual(h.get('cscaDailyPlan').completed,[]);
  training=false; h.events['csca-view-idle'](); await settle();
  assert.deepEqual(h.get('cscaDailyPlan').completed,['review']);
});

test('fast answer writes preserve the synchronized daily plan', async () => {
  const h=harness({initial:{cscaDailyPlan:plan(['review'])}}); await h.events.DOMContentLoaded(); await settle();
  const before=h.requests.length;
  h.put('cscaStats',{done:42}); h.events.online(); await settle();
  assert.equal(h.requests.slice(before).filter(r=>r.method==='PATCH').length,1);
  assert.deepEqual(JSON.parse(h.row.data.values.cscaDailyPlan).completed,['review']);
  assert.equal(JSON.parse(h.row.data.values.cscaStats).done,42);
});

test('a remote plan-only change does not block a pending local answer', async () => {
  const h=harness({initial:{cscaDailyPlan:plan()}}); await h.events.DOMContentLoaded(); await settle();
  h.row={revision:h.row.revision+1,data:{...h.row.data,values:{...h.row.data.values,cscaDailyPlan:JSON.stringify(plan(['review']))}}};
  h.put('cscaStats',{done:4});
  await h.events.online(); await settle();
  assert.equal(JSON.parse(h.row.data.values.cscaStats).done,4);
  assert.deepEqual(h.get('cscaDailyPlan').completed,['review']);
});

test('independent answers stay intact while daily completions still sync', async () => {
  const h=harness({initial:{cscaDailyPlan:plan()}}); await h.events.DOMContentLoaded(); await settle();
  const base=h.get('cscaCloudBaselineV1').revision;
  h.row={revision:base+1,data:{...h.row.data,values:{...h.row.data.values,
    cscaStats:JSON.stringify({done:31}),cscaDailyPlan:JSON.stringify(plan(['focus']))}}};
  h.put('cscaStats',{done:4});
  h.put('cscaDailyPlan',plan(['review']));
  await h.events.online(); await settle();
  assert.deepEqual(h.get('cscaDailyPlan').completed,['review','focus']);
  assert.deepEqual(JSON.parse(h.row.data.values.cscaDailyPlan).completed,['review','focus']);
  assert.equal(h.get('cscaStats').done,4);
  assert.equal(JSON.parse(h.row.data.values.cscaStats).done,31);
  assert.equal(h.get('cscaCloudBaselineV1').revision,base);
  assert.match(h.element('cloudStatus').textContent,/изменения/);
});

test('a completed plan task uploads while the results screen is still open', async () => {
  const h=harness({initial:{cscaDailyPlan:plan()}}); await h.events.DOMContentLoaded(); await settle();
  h.ctx.document.querySelector=selector=>selector.includes('#practiceView') ? {} : null;
  h.events['csca-view-active']();
  h.put('cscaDailyPlan',plan(['review']));
  await h.events.online(); await settle();
  assert.deepEqual(JSON.parse(h.row.data.values.cscaDailyPlan).completed,['review']);
  assert.equal(h.emitted.filter(event=>event==='csca-daily-plan-applied').length,0);
});

test('a concurrent daily-plan write retries and keeps both completions', async () => {
  const h=harness({initial:{cscaDailyPlan:plan()}}); await h.events.DOMContentLoaded(); await settle();
  const fetch=h.ctx.fetch;
  let raced=false;
  h.ctx.fetch=async (url,options)=>{
    if (options?.method==='PATCH' && !raced) {
      raced=true;
      h.row={revision:h.row.revision+1,data:{...h.row.data,values:{...h.row.data.values,cscaDailyPlan:JSON.stringify(plan(['focus']))}}};
    }
    return fetch(url,options);
  };
  h.put('cscaDailyPlan',plan(['review']));
  h.events.online(); await settle();
  h.timers.findLast(t=>t.delay===1000&&!t.cancelled)(); await settle();
  assert.deepEqual(JSON.parse(h.row.data.values.cscaDailyPlan).completed,['review','focus']);
  assert.deepEqual(h.get('cscaDailyPlan').completed,['review','focus']);
});

test('a lost daily-plan write response is recovered without duplicating completion', async () => {
  const h=harness({initial:{cscaDailyPlan:plan()}}); await h.events.DOMContentLoaded(); await settle();
  const fetch=h.ctx.fetch;
  h.ctx.fetch=async (url,options)=>{
    const result=await fetch(url,options);
    if (options?.method==='PATCH') throw new TypeError('response lost');
    return result;
  };
  h.put('cscaDailyPlan',plan(['review'])); h.events.online(); await settle();
  const revision=h.row.revision;
  h.ctx.fetch=fetch;
  h.timers.findLast(t=>t.delay===2000&&!t.cancelled)(); await settle();
  assert.equal(h.row.revision,revision);
  assert.deepEqual(h.get('cscaDailyPlan').completed,['review']);
});

test('answer statistics and daily completion synchronize together', async () => {
  const phone=harness({initial:{cscaDailyPlan:plan()}}); await phone.events.DOMContentLoaded(); await settle();
  phone.put('cscaStats',{done:28});
  phone.put('cscaDailyPlan',plan(['review']));
  phone.events.online(); await settle();
  const tablet=harness({baseline:0,initial:{cscaStats:{done:3},cscaDailyPlan:plan()}});
  tablet.row=structuredClone(phone.row);
  await tablet.events.DOMContentLoaded(); await settle();
  // A new device with independent progress must not silently overwrite either copy.
  assert.equal(tablet.get('cscaStats').done,3);
  assert.match(tablet.element('cloudStatus').textContent,/Объедини/);
  const returning=harness({initial:{cscaStats:{done:3},cscaDailyPlan:plan()}});
  await returning.events.DOMContentLoaded(); await settle();
  returning.row=structuredClone(phone.row);
  returning.events.online(); await settle();
  assert.equal(returning.get('cscaStats').done,28);
  assert.deepEqual(returning.get('cscaDailyPlan').completed,['review']);
});

test('a local completion made during a request is never replaced by its older snapshot', async () => {
  const h=harness({initial:{cscaDailyPlan:plan()}}); await h.events.DOMContentLoaded(); await settle();
  const fetch=h.ctx.fetch;
  let changed=false;
  h.ctx.fetch=async (url,options)=>{
    const response=await fetch(url,options);
    if (options?.method==='PATCH' && !changed) {
      changed=true;
      h.put('cscaDailyPlan',plan(['review','focus']));
    }
    return response;
  };
  h.put('cscaDailyPlan',plan(['review'])); h.events.online(); await settle();
  assert.deepEqual(h.get('cscaDailyPlan').completed,['review','focus']);
  h.timers.findLast(t=>t.delay===1000&&!t.cancelled)(); await settle();
  assert.deepEqual(JSON.parse(h.row.data.values.cscaDailyPlan).completed,['review','focus']);
});

test('remote progress waits while a training screen is open', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  h.row={revision:h.row.revision+1,data:{...h.row.data,values:{...h.row.data.values,cscaStats:JSON.stringify({done:28})}}};
  h.ctx.document.querySelector=()=>({});
  h.events.online(); await settle();
  assert.equal(h.events.reloaded,undefined);
  assert.equal(h.get('cscaCloudPendingV1'),null);
  h.ctx.document.querySelector=()=>null;
  h.events.online(); await settle();
  assert.equal(h.events.reloaded,undefined);
  assert.equal(h.get('cscaStats').done,28);
  assert.ok(h.emitted.includes('csca-cloud-applied'));
});

test('network failure retries automatically and uploads the unsent answer', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  const fetch=h.ctx.fetch;
  h.put('cscaStats',{done:28});
  h.ctx.fetch=async()=>{throw new TypeError('network offline');};
  await h.events.online(); await settle();
  assert.equal(h.get('cscaStats').done,28);
  assert.equal(h.element('cloudRetry').hidden,false);
  assert.match(h.element('cloudStatus').textContent,/Автоматическая попытка/);
  h.ctx.fetch=fetch;
  const retry=h.timers.findLast(timer=>timer.delay===2000&&!timer.cancelled);
  assert.ok(retry);
  retry(); await settle();
  assert.equal(JSON.parse(h.row.data.values.cscaStats).done,28);
  assert.equal(h.element('cloudRetry').hidden,true);
});

test('a timed-out upload that reached the server is acknowledged without duplicating it', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  const fetch=h.ctx.fetch;
  h.put('cscaStats',{done:28});
  h.ctx.fetch=async(url,options)=>{
    const response=await fetch(url,options);
    if(options?.method==='PATCH') throw new TypeError('response lost');
    return response;
  };
  await h.events.online(); await settle();
  const revision=h.row.revision;
  h.ctx.fetch=fetch;
  h.timers.findLast(timer=>timer.delay===2000&&!timer.cancelled)();
  await settle();
  assert.equal(h.row.revision,revision);
  assert.equal(h.get('cscaCloudBaselineV1').revision,revision);
});

test('an aborted long request releases the sync lock for manual retry', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  const fetch=h.ctx.fetch;
  h.ctx.fetch=(url,options)=>new Promise((resolve,reject)=>{
    options.signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true});
  });
  h.events.online(); await settle();
  const timeout=h.timers.findLast(timer=>timer.delay===30000&&!timer.cancelled);
  assert.ok(timeout);
  timeout(); await settle();
  assert.equal(h.element('cloudRetry').hidden,false);
  h.ctx.fetch=fetch;
  h.element('cloudRetry').click(); await settle();
  assert.equal(h.element('cloudRetry').hidden,true);
});


test('private notifications fetch changes without periodic polling or page reload', async () => {
  const h=harness({sockets:true}); await h.events.DOMContentLoaded(); await settle();
  const ws=h.connections[0]; assert.ok(ws);
  ws.open();
  const join=ws.sent[0];
  assert.equal(join.event,'phx_join');
  assert.equal(join.topic,'realtime:csca-progress:user-1');
  assert.equal(join.payload.config.private,true);
  assert.equal(join.payload.access_token,'access');
  ws.receive({topic:join.topic,event:'phx_reply',ref:'1',payload:{status:'ok'}});
  await settle();
  assert.deepEqual(h.intervals.map(x=>x.delay),[20000]); // connection heartbeat only
  const before=h.requests.length;
  h.row={revision:h.row.revision+1,data:{...h.row.data,values:{...h.row.data.values,cscaStats:JSON.stringify({done:28})}}};
  ws.receive({topic:'realtime:csca-progress:other',event:'broadcast',payload:{event:'progress_changed',payload:{revision:h.row.revision}}});
  await settle(); assert.equal(h.requests.length,before);
  ws.receive({topic:join.topic,event:'broadcast',payload:{event:'progress_changed',payload:{revision:h.row.revision}}});
  await settle();
  assert.equal(h.get('cscaStats').done,28);
  assert.equal(h.events.reloaded,undefined);
  const after=h.requests.length;
  ws.receive({topic:join.topic,event:'broadcast',payload:{event:'progress_changed',payload:{revision:h.row.revision}}});
  await settle(); assert.equal(h.requests.length,after);
  h.ctx.document.visibilityState='hidden'; h.events.visibilitychange();
  assert.equal(ws.readyState,3); assert.ok(h.intervals[0].cancelled);
});

test('private notes and reports are never newly uploaded', async () => {
  const h=harness({revision:0,baseline:0});
  h.put('cscaQuestionNotes',{'q1':'private note'});
  h.put('cscaQuestionReports',[{text:'private report'}]);
  await h.events.DOMContentLoaded(); await settle();
  assert.equal(h.row.data.values.cscaQuestionNotes,null);
  assert.equal(h.row.data.values.cscaQuestionReports,null);
  assert.equal(h.get('cscaQuestionNotes').q1,'private note');
});

test('sign out parks local data and hides it from the next account', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  h.put('cscaQuestionNotes',{'q1':'private note'});
  const previous=h.get('cscaStats');
  h.element('cloudLogout').click(); await settle();
  assert.equal(h.get('cscaCloudAuthV1'),null);
  assert.equal(h.get('cscaStats'),null);
  assert.equal(h.get('cscaQuestionNotes'),null);
  const vault=h.get('cscaCloudAccountVaultV1:user-1');
  assert.deepEqual(JSON.parse(vault[0].data.values.cscaStats),previous);
  assert.equal(JSON.parse(vault[0].data.values.cscaQuestionNotes).q1,'private note');
  assert.equal(h.events.reloaded,true);
});

test('a returning account can recover its own parked copy after PKCE login', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  h.put('cscaQuestionNotes',{'q1':'private note'});
  h.element('cloudLogout').click(); await settle();
  const vault=h.get('cscaCloudAccountVaultV1:user-1');
  const next=harness({signedOut:true,baseline:0,search:'?code=example',initial:{
    cscaStats:{done:0}, 'cscaCloudAccountVaultV1:user-1':vault,
    cscaCloudPkceV1:{verifier:'verifier',createdAt:Date.now()}
  }});
  const fetch=next.ctx.fetch;
  next.ctx.fetch=async (url,options)=>{
    if (url.includes('grant_type=pkce')) return {ok:true,text:async()=>JSON.stringify({
      access_token:'access',refresh_token:'refresh',expires_at:9999999999,user:{id:'user-1',email:'test@example.com'}
    })};
    return fetch(url,options);
  };
  await next.events.DOMContentLoaded(); await settle();
  assert.equal(next.get('cscaQuestionNotes').q1,'private note');
  assert.equal(next.get('cscaCloudAccountVaultV1:user-1')[0].restored,true);
  assert.equal(next.get('cscaCloudPkceV1'),null);
});

test('other tabs discard the previous account view on sign out', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  h.ctx.localStorage.removeItem('cscaCloudAuthV1');
  h.events.storage({key:'cscaCloudAuthV1'});
  assert.equal(h.events.reloaded,true);
});

test('background network failures do not start recurring retries', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  h.ctx.document.visibilityState='hidden';
  h.ctx.fetch=async()=>{throw new TypeError('offline');};
  await h.events.online(); await settle();
  assert.equal(h.timers.filter(t=>t.delay===2000&&!t.cancelled).length,0);
  assert.match(h.element('cloudStatus').textContent,/при возвращении/);
});

test('legacy cloud notes are not copied from the device into a new revision', async () => {
  const h=harness();
  h.row.data.values.cscaQuestionNotes=JSON.stringify({old:'legacy'});
  await h.events.DOMContentLoaded(); await settle();
  assert.equal(h.get('cscaCloudBaselineV1').safeFastWrite,false);
  h.put('cscaQuestionNotes',{new:'private'});
  h.put('cscaStats',{done:29});
  h.events.online(); await settle();
  assert.equal(h.row.data.values.cscaQuestionNotes,JSON.stringify({old:'legacy'}));
  assert.equal(h.get('cscaQuestionNotes').new,'private');
});

test('unchanged progress requests only the revision', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  const before=h.requests.length;
  h.events.online(); await settle();
  const requests=h.requests.slice(before);
  assert.equal(requests.length,1);
  assert.match(requests[0].url,/select=revision&/);
  assert.equal(requests[0].method,'GET');
});

test('a local change uses a guarded write without downloading the full copy', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  assert.equal(h.get('cscaCloudBaselineV1').safeFastWrite,true);
  const before=h.requests.length, revision=h.row.revision;
  h.put('cscaStats',{done:28});
  h.events['csca-progress-saved']({detail:'cscaStats'});
  h.timers.findLast(t=>t.delay===1000&&!t.cancelled)();
  await settle();
  const requests=h.requests.slice(before);
  assert.equal(requests.length,1);
  assert.equal(requests[0].method,'PATCH');
  assert.match(requests[0].url,new RegExp('revision=eq.'+revision));
  assert.equal(JSON.parse(h.row.data.values.cscaStats).done,28);
});

test('a competing write falls back to conflict handling without overwriting', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  const revision=h.row.revision;
  h.row={revision:revision+1,data:{...h.row.data,values:{...h.row.data.values,cscaStats:JSON.stringify({done:31})}}};
  h.put('cscaStats',{done:28});
  const before=h.requests.length;
  h.events.online(); await settle();
  assert.equal(JSON.parse(h.row.data.values.cscaStats).done,31);
  assert.equal(h.get('cscaStats').done,28);
  assert.ok(h.requests.slice(before).some(r=>r.method==='PATCH'));
  assert.ok(h.requests.slice(before).some(r=>r.url.includes('select=revision,data')));
  assert.match(h.element('cloudStatus').textContent,/изменения/);
});

test('training suspends notifications but still saves answers and reconnects on exit', async () => {
  const h=harness({sockets:true}); await h.events.DOMContentLoaded(); await settle();
  const ws=h.connections[0]; ws.open();
  ws.receive({topic:ws.sent[0].topic,event:'phx_reply',ref:'1',payload:{status:'ok'}});
  await settle();
  let training=true;
  h.ctx.document.querySelector=selector=>training && selector.includes('#practiceView') ? {} : null;
  h.events['csca-view-active']();
  assert.equal(ws.readyState,3);
  assert.ok(h.intervals[0].cancelled);
  h.put('cscaStats',{done:30});
  h.events['csca-progress-saved']({detail:'cscaStats'});
  h.timers.findLast(t=>t.delay===1000&&!t.cancelled)();
  await settle();
  assert.equal(JSON.parse(h.row.data.values.cscaStats).done,30);
  assert.equal(h.connections.length,1);
  training=false;
  h.events['csca-view-idle'](); await settle();
  assert.equal(h.connections.length,2);
});

test('unknown cloud fields survive a full upload and disable the fast path', async () => {
  const h=harness();
  h.row.data.values.futureField=JSON.stringify({value:42});
  await h.events.DOMContentLoaded(); await settle();
  assert.equal(h.get('cscaCloudBaselineV1').safeFastWrite,false);
  h.put('cscaStats',{done:32});
  h.events.online(); await settle();
  assert.equal(h.row.data.values.futureField,JSON.stringify({value:42}));
  assert.equal(JSON.parse(h.row.data.values.cscaStats).done,32);
});

test('training transfer is shared while the local resume pointer stays on its device', async () => {
  const sender = harness({revision:0, baseline:0});
  const checkpoint = {id:'transfer-1', expires:Date.now() + 60000,
    session:{deck:['question-1'], index:0, questionPausedAt:Date.now()}};
  sender.put('cscaTrainingTransfer', checkpoint);
  sender.put('cscaLocalTransfer', checkpoint.id);
  sender.put('cscaActiveSession', checkpoint.session);
  await sender.events.DOMContentLoaded(); await settle();
  assert.deepEqual(JSON.parse(sender.row.data.values.cscaTrainingTransfer), checkpoint);
  assert.equal(sender.row.data.values.cscaLocalTransfer, undefined);
  assert.equal(sender.row.data.values.cscaActiveSession, null);

  const receiver = harness({baseline:0});
  receiver.put('cscaStats',{done:0});
  receiver.row = sender.row;
  await receiver.events.DOMContentLoaded(); await settle();
  assert.deepEqual(receiver.get('cscaTrainingTransfer'), checkpoint);
  assert.equal(receiver.get('cscaLocalTransfer'), null);
});

test('exam date travels between devices without overwriting an answer made in parallel', async () => {
  const phone = harness({revision:0, baseline:0});
  await phone.events.DOMContentLoaded(); await settle();
  const mac = harness({baseline:0});
  mac.put('cscaStats', {done:0});
  mac.row = phone.row;
  await mac.events.DOMContentLoaded(); await settle();

  phone.put('cscaExamDate', '2027-03-13');
  await phone.element('cloudRetry').click(); await settle();
  assert.equal(JSON.parse(phone.row.data.values.cscaExamDate), '2027-03-13');

  mac.put('cscaStats', {done:4});
  mac.row = phone.row;
  await mac.element('cloudRetry').click(); await settle();
  assert.equal(mac.get('cscaExamDate'), '2027-03-13');
  assert.equal(mac.get('cscaStats').done, 4);
  await mac.element('cloudRetry').click(); await settle();
  assert.equal(JSON.parse(mac.row.data.values.cscaStats).done, 4);
  assert.equal(JSON.parse(mac.row.data.values.cscaExamDate), '2027-03-13');
});

test('a date can reach a device with unsynced progress without replacing that progress', async () => {
  const h = harness({baseline:0});
  h.row.data.values.cscaExamDate = JSON.stringify('2027-03-13');
  await h.events.DOMContentLoaded(); await settle();
  assert.equal(h.get('cscaExamDate'), '2027-03-13');
  assert.equal(h.get('cscaStats').done, 3);
  assert.equal(h.row.revision, 1);
});

test('official results are uploaded with private progress and downloaded on an empty device', async () => {
  const record = { id: 'real1', year: 2026, month: 12, subject: 'math', score: 87.5, note: '', updatedAt: 1 };
  const writer = harness({ revision: 0, baseline: 0, initial: { cscaOfficialResults: [record] } });
  await writer.events.DOMContentLoaded();
  await settle();
  assert.deepEqual(JSON.parse(writer.row.data.values.cscaOfficialResults), [record]);

  const reader = harness({ baseline: 0, initial: { cscaStats: { done: 0 } } });
  reader.row = writer.row;
  await reader.events.DOMContentLoaded();
  await settle();
  assert.deepEqual(reader.get('cscaOfficialResults'), [record]);
  assert.ok(reader.emitted.includes('csca-cloud-applied'));
});
