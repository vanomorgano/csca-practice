'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto, createHash } = require('node:crypto');
const source = fs.readFileSync(require.resolve('../sync.js'), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));
async function settle() { for (let i=0;i<20;i++) await tick(); }
function harness({ revision = 1, baseline = 1 } = {}) {
  const values = new Map(), events = {}, elements = {}, requests = [], timers = [];
  const put = (k,v) => values.set(k, JSON.stringify(v));
  const get = k => values.has(k) ? JSON.parse(values.get(k)) : null;
  const auth = { user: { id:'user-1', email:'test@example.com' }, access_token:'access', refresh_token:'refresh', expires_at: 9999999999 };
  put('cscaCloudAuthV1', auth);
  put('cscaStats', { done: 3 });
  if (baseline) put('cscaCloudBaselineV1', { user:'user-1', revision:baseline, hash:'old' });
  let row = revision ? { revision, data:{ format:1, values:{ cscaStats:JSON.stringify({done:9}) } } } : null;
  const element = id => elements[id] ||= { hidden:false, textContent:'', value:'test@example.com',
    querySelector: () => ({ disabled:false }), addEventListener(type, fn) { this[type] = fn; } };
  const ctx = {
    window: { CSCA_SYNC_CONFIG:{url:'https://example.supabase.co',publishableKey:'public'},
      addEventListener(type,fn) { events[type] = fn; } },
    document: { visibilityState:'visible', querySelector:() => null, getElementById:element, addEventListener(type,fn) { events[type] = fn; } },
    localStorage: { getItem:k => values.get(k) ?? null, setItem:(k,v) => values.set(k,String(v)), removeItem:k => values.delete(k) },
    navigator: { onLine:true }, location:{ hash:'', origin:'https://example.com', pathname:'/csca-practice/', search:'', assign(url) { events.destination = url; }, reload() { events.reloaded = true; } },
    history:{replaceState(){}}, crypto:webcrypto, TextEncoder, URL, URLSearchParams, Date, AbortController, confirm:() => true,
    setTimeout:(fn,delay) => { fn.delay=delay; timers.push(fn); return timers.length; },
    clearTimeout(id){ if (timers[id-1]) timers[id-1].cancelled=true; }, setInterval(){},
    fetch: async (url, opts={}) => {
      requests.push({url,method:opts.method || 'GET',body:opts.body});
      let result;
      if (!opts.method) result = row ? [row] : [];
      else if (opts.method === 'PATCH') {
        if (!row || !url.includes('revision=eq.' + row.revision)) result = [];
        else { row = JSON.parse(opts.body); result = [row]; }
      } else if (opts.method === 'POST' && url.includes('/rest/')) {
        row = JSON.parse(opts.body); result = [row];
      } else result = {};
      return { ok:true, text:async () => JSON.stringify(result) };
    }
  };
  vm.runInNewContext(source,ctx);
  return { events, element, get, put, requests, timers, ctx, get row() {return row;}, set row(v) {row=v;} };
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
  assert.equal(h.events.reloaded,true);
  assert.equal(h.get('cscaCloudPendingV1').baseline.revision,1);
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
  h.element('cloudGoogle').click();
  const url=new URL(h.events.destination);
  assert.equal(url.origin,'https://example.supabase.co');
  assert.equal(url.pathname,'/auth/v1/authorize');
  assert.equal(url.searchParams.get('provider'),'google');
  assert.equal(url.searchParams.get('redirect_to'),'https://example.com/csca-practice/');
});

test('a remote answer downloads automatically despite a changed device session', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  const revision=h.row.revision;
  h.put('cscaActiveSession',{ index:2 });
  h.row={revision:revision+1,data:{...h.row.data,values:{...h.row.data.values,cscaStats:JSON.stringify({done:28})}}};
  h.events.online(); await settle();
  assert.equal(h.events.reloaded,true);
  const pending=h.get('cscaCloudPendingV1');
  assert.equal(JSON.parse(pending.data.values.cscaStats).done,28);
  assert.equal(JSON.parse(pending.data.values.cscaActiveSession).index,2);
  assert.ok(pending.baseline.sharedHash);
});

test('device-only changes do not upload another cloud revision', async () => {
  const h=harness(); await h.events.DOMContentLoaded(); await settle();
  const revision=h.row.revision;
  h.put('cscaDailyPlan',{date:'2026-12-27'});
  h.events.online(); await settle();
  assert.equal(h.row.revision,revision);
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
  assert.equal(h.events.reloaded,true);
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

