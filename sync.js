(() => {
  'use strict';
  const config = window.CSCA_SYNC_CONFIG || {};
  const keys = ['cscaStats','cscaTimingStats','cscaWrong','cscaDeferred','cscaQuestionLanguage',
    'cscaReviewSchedule','cscaFavorites','cscaFormulaFavorites','cscaExamHistory',
    'cscaEnglishWordStats','cscaEnglishWordReview','cscaFormulaRecall','cscaDailyPlan',
    'cscaDailyStats','cscaActiveSession','cscaSessionsByMode','cscaQuestionNotes','cscaQuestionReports'];
  const sessionKey = 'cscaCloudAuthV1', baselineKey = 'cscaCloudBaselineV1';
  const pendingKey = 'cscaCloudPendingV1', backupKey = 'cscaCloudBackupV1';
  const ownerKey = 'cscaCloudOwnerV1';
  const deviceKeys = new Set(['cscaQuestionLanguage', 'cscaDailyPlan', 'cscaActiveSession', 'cscaSessionsByMode']);
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const snapshot = () => ({ format: 1, values: Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])) });
  const parsed = (data, key, fallback) => {
    try { return JSON.parse(data.values[key]) ?? fallback; } catch { return fallback; }
  };
  const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const add = (a, b) => Math.min(Number.MAX_SAFE_INTEGER, count(a) + count(b));
  function mergeIndependent(local, cloud) {
    // Historical counters have no event IDs. The user must confirm that they are independent.
    const result = { format: 1, values: { ...cloud.values } };
    const put = (key, value) => { result.values[key] = JSON.stringify(value); };
    const pair = key => [object(parsed(local, key, {})), object(parsed(cloud, key, {}))];
    const counters = (a, b, names) => Object.fromEntries(names.map(name => [name, add(a?.[name], b?.[name])]));
    const combineMap = (a, b, combine) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])]
      .map(key => [key, combine(a[key], b[key])]));
    const [a, b] = pair('cscaStats');
    const latest = String(a.lastDay || '') >= String(b.lastDay || '') ? a : b;
    put('cscaStats', { ...counters(a, b, ['done', 'correct']), streak: count(latest.streak),
      lastDay: latest.lastDay || '', byTopic: combineMap(object(a.byTopic), object(b.byTopic), (x,y) => counters(x,y,['done','correct'])) });
    const [ta, tb] = pair('cscaTimingStats');
    put('cscaTimingStats', { all: counters(ta.all,tb.all,['count','totalMs']),
      byTopic: combineMap(object(ta.byTopic),object(tb.byTopic),(x,y) => counters(x,y,['count','totalMs'])) });
    const [da, db] = pair('cscaDailyStats');
    put('cscaDailyStats', combineMap(da,db,(x,y) => counters(x,y,['done','correct'])));
    const [wa, wb] = pair('cscaEnglishWordStats');
    put('cscaEnglishWordStats', combineMap(wa,wb,(x,y) => counters(x,y,['seen','correct'])));
    for (const key of ['cscaWrong','cscaDeferred','cscaFavorites','cscaFormulaFavorites']) {
      const x = parsed(local,key,[]), y = parsed(cloud,key,[]);
      put(key,[...new Set([...(Array.isArray(x)?x:[]),...(Array.isArray(y)?y:[])])]);
    }
    for (const key of ['cscaReviewSchedule','cscaEnglishWordReview','cscaFormulaRecall','cscaQuestionNotes']) {
      const [x,y] = pair(key);
      put(key,{ ...y, ...x });
    }
    const history = [...(Array.isArray(parsed(local,'cscaExamHistory',[])) ? parsed(local,'cscaExamHistory',[]) : []),
      ...(Array.isArray(parsed(cloud,'cscaExamHistory',[])) ? parsed(cloud,'cscaExamHistory',[]) : [])];
    put('cscaExamHistory', [...new Map(history.map((entry,i) => [entry?.startedAt ?? 'unknown-'+i, entry])).values()]
      .sort((x,y) => (y?.startedAt || 0)-(x?.startedAt || 0)).slice(0,30));
    // Keep this device's current session and preferences.
    for (const key of ['cscaQuestionLanguage','cscaDailyPlan','cscaActiveSession','cscaSessionsByMode','cscaQuestionReports']) {
      if (local.values[key] != null) result.values[key] = local.values[key];
    }
    return result;
  }
  function valid(data) {
    if (!data || data.format !== 1 || !data.values || typeof data.values !== 'object') return false;
    return keys.every(key => {
      const value = data.values[key];
      if (value === null || value === undefined) return true;
      if (typeof value !== 'string') return false;
      try { JSON.parse(value); return true; } catch { return false; }
    });
  }
  // Apply a user-approved download before the application reads its local state.
  try {
    const pending = read(pendingKey);
    if (pending?.baseline?.user && pending.baseline.user === read(sessionKey)?.user?.id &&
        valid(pending.data) && read(backupKey)) {
      for (const key of keys) {
        const value = pending.data.values[key];
        if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, value);
      }
      write(baselineKey, pending.baseline);
      write(ownerKey, pending.baseline.user);
      localStorage.removeItem(pendingKey);
    }
  } catch { /* The backup remains available if storage fails. */ }

  let auth = read(sessionKey), busy = false, timer, lastCheck = 0, queuedCheck = false;
  let retryTimer = null, retryAttempt = 0, nextRetryAt = 0;
  const byId = id => document.getElementById(id);
  const configured = () => Boolean(config.url && config.publishableKey);
  function status(message) { if (byId('cloudStatus')) byId('cloudStatus').textContent = message; }
  function paint() {
    if (!byId('cloudLoginForm')) return;
    byId('cloudEmailOption').hidden = Boolean(auth);
    byId('cloudControls').hidden = !auth;
    byId('cloudGoogle').hidden = Boolean(auth);
    byId('cloudAccount').textContent = auth?.user?.email || 'Вход выполнен';
    if (!auth) byId('cloudRetry').hidden = true;
    const owner = read(ownerKey) || read(baselineKey)?.user;
    byId('cloudUpload').disabled = Boolean(auth && owner && owner !== auth.user?.id);
  }
  async function digest(data, sharedOnly = false) {
    const included = sharedOnly ? keys.filter(key => !deviceKeys.has(key)) : keys;
    const normalized = { format: 1, values: Object.fromEntries(included.map(key => [key, data.values[key] ?? null])) };
    const bytes = new TextEncoder().encode(JSON.stringify(normalized));
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2, '0')).join('');
  }
  async function request(path, options = {}, token = '') {
    const headers = { apikey: config.publishableKey, 'Content-Type': 'application/json', ...options.headers };
    if (token) headers.Authorization = 'Bearer ' + token;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    let response, body;
    try {
      response = await fetch(config.url + path, {
        ...options, headers, signal: controller.signal, cache: 'no-store', redirect: 'error'
      });
      body = await response.text();
    } catch (error) {
      const failure = new Error(controller.signal.aborted ? 'Сервис долго не отвечает.' : 'Не удалось связаться с сервисом.');
      failure.retryable = true;
      throw failure;
    } finally {
      clearTimeout(timeout);
    }
    if (!response.ok) {
      const error = new Error('Сервис вернул ошибку ' + response.status);
      error.status = response.status;
      error.retryable = response.status === 408 || response.status === 429 || response.status >= 500;
      throw error;
    }
    return body ? JSON.parse(body) : null;
  }
  function saveAuth(data) {
    if (!data?.user?.id || !data.access_token || !data.refresh_token) throw new Error('Войди снова.');
    auth = {
      access_token: data.access_token, refresh_token: data.refresh_token,
      expires_at: data.expires_at || Math.floor(Date.now()/1000) + (data.expires_in || 3600),
      user: { id: data.user.id, email: data.user.email }
    };
    write(sessionKey, auth);
  }
  async function token() {
    if (!auth?.access_token || !auth?.refresh_token) throw new Error('Войди снова.');
    if (auth.expires_at > Date.now()/1000 + 60) return auth.access_token;
    const user = auth.user.id;
    const refresh = async () => {
      const latest = read(sessionKey);
      if (latest?.user?.id !== user) throw new Error('Аккаунт изменился. Повтори действие.');
      auth = latest;
      if (auth.expires_at > Date.now()/1000 + 60) return auth.access_token;
      const result = await request('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', body: JSON.stringify({ refresh_token: auth.refresh_token })
      });
      if (read(sessionKey)?.user?.id !== user || result?.user?.id !== user) {
        throw new Error('Аккаунт изменился. Повтори действие.');
      }
      saveAuth(result);
      return auth.access_token;
    };
    return navigator.locks ? navigator.locks.request('csca-cloud-refresh', refresh) : refresh();
  }
  async function remote() {
    const user = auth?.user?.id;
    const access = await token();
    const rows = await request('/rest/v1/csca_progress?select=revision,data', {}, access);
    ensureAccount(user);
    return { row: rows[0] || null, access, user };
  }
  function ensureAccount(user) {
    if (!user || auth?.user?.id !== user || read(sessionKey)?.user?.id !== user) {
      throw new Error('Аккаунт изменился. Повтори действие.');
    }
  }
  function hasProgress(data) {
    const stats = parsed(data,'cscaStats',{});
    const words = parsed(data,'cscaEnglishWordStats',{});
    return count(stats.done) > 0 || Object.values(object(words)).some(v => count(v?.seen) > 0) ||
      ['cscaWrong','cscaDeferred','cscaFavorites','cscaFormulaFavorites','cscaExamHistory'].some(key => {
        const value = parsed(data,key,[]); return Array.isArray(value) && value.length > 0;
      }) || ['cscaQuestionNotes','cscaFormulaRecall','cscaReviewSchedule'].some(key => Object.keys(object(parsed(data,key,{}))).length > 0);
  }
  function safeToReload() {
    return !document.querySelector('#practiceView:not([hidden]), #englishView:not([hidden]), dialog[open]') &&
      !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  }
  async function stageDownload(data, row, accessHash, user, automatic = false) {
    ensureAccount(user);
    if (automatic && !safeToReload()) {
      status('В облаке новый прогресс. Он загрузится после выхода из тренировки.');
      return;
    }
    const incoming = { format: data.format, values: { ...data.values } };
    if (automatic) {
      for (const key of deviceKeys) incoming.values[key] = localStorage.getItem(key);
    }
    const sharedHash = await digest(row.data, true);
    ensureAccount(user);
    if (automatic && !safeToReload()) return;
    write(backupKey, snapshot());
    write(pendingKey, { data: incoming, baseline: {
      user, revision: row.revision, hash: accessHash, sharedHash
    } });
    location.reload();
  }
  function showMerge(show) { if (byId('cloudMerge')) byId('cloudMerge').hidden = !show; }
  function clearRetry() {
    clearTimeout(retryTimer);
    retryTimer = null;
    nextRetryAt = 0;
  }
  function scheduleRetry(error) {
    clearRetry();
    const delay = [2000, 5000, 15000, 30000, 60000][Math.min(retryAttempt++, 4)];
    nextRetryAt = Date.now() + delay;
    status('Прогресс сохранён на устройстве. ' + error.message +
      ' Автоматическая попытка через ' + delay / 1000 + ' с.');
    byId('cloudRetry').hidden = false;
    retryTimer = setTimeout(() => { nextRetryAt = 0; check(); }, delay);
  }
  async function guarded(fn) {
    if (busy) return;
    busy = true;
    try {
      await fn();
      clearRetry();
      retryAttempt = 0;
      byId('cloudRetry').hidden = true;
    } catch (error) {
      if (error.retryable && auth) scheduleRetry(error);
      else status('Не удалось синхронизировать. Локальный прогресс сохранён. ' + error.message);
    }
    finally {
      busy = false; paint();
      if (queuedCheck) {
        queuedCheck = false;
        if (!nextRetryAt) schedule();
      }
    }
  }
  async function upload(explicit = false) {
    const { row, access, user } = await remote();
    const data = snapshot(), hash = await digest(data), sharedHash = await digest(data, true);
    ensureAccount(user);
    const base = read(baselineKey);
    const sameUser = base?.user === user;
    const owner = read(ownerKey) || base?.user;
    showMerge(false);
    if (owner && owner !== user) {
      status('Здесь сохранён прогресс другого аккаунта. Чтобы посмотреть прогресс текущего аккаунта, загрузи его из облака.');
      return;
    }
    if (!explicit) {
      if (!sameUser) {
        if (!row) return upload(true);
        if (!valid(row.data)) throw new Error('Не удалось прочитать облачную копию.');
        const cloudHash = await digest(row.data);
        const cloudSharedHash = await digest(row.data, true);
        ensureAccount(user);
        if (hash === cloudHash || sharedHash === cloudSharedHash) {
          write(baselineKey, { user, revision: row.revision, hash, sharedHash });
          write(ownerKey, user);
          status('Прогресс синхронизирован.'); return;
        }
        if (!hasProgress(data)) return stageDownload(row.data, row, cloudHash, user, true);
        showMerge(true);
        status('На устройстве и в облаке есть разные данные. Объедини их или выбери копию вручную.'); return;
      }
      if (row?.revision !== base.revision) {
        if (row && valid(row.data)) {
          const cloudSharedHash = await digest(row.data, true);
          if (sharedHash === cloudSharedHash) {
            write(baselineKey, { user, revision: row.revision, hash, sharedHash });
            status('Прогресс синхронизирован.'); return;
          }
          if (hash === base.hash || (base.sharedHash && sharedHash === base.sharedHash)) {
            return stageDownload(row.data, row, await digest(row.data), user, true);
          }
        }
        showMerge(false);
        status('В облаке есть изменения. Выбери загрузку или сохранение вручную.'); return;
      }
      if (hash === base.hash || sharedHash === base.sharedHash) {
        if (!base.sharedHash) write(baselineKey, { ...base, sharedHash });
        status('Прогресс синхронизирован.'); return;
      }
    }
    const revision = (row?.revision || 0) + 1;
    const body = JSON.stringify(row ? { revision, data } : { user_id: user, revision, data });
    const result = row
      ? await request('/rest/v1/csca_progress?revision=eq.' + row.revision, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body }, access)
      : await request('/rest/v1/csca_progress', { method: 'POST', headers: { Prefer: 'return=representation' }, body }, access);
    if (!result?.length) throw new Error('Данные изменились на другом устройстве. Повтори проверку.');
    ensureAccount(user);
    write(baselineKey, { user, revision, hash, sharedHash });
    write(ownerKey, user);
    status('Прогресс сохранён в облаке.');
  }
  async function check(force = false) {
    if (!auth || !configured()) return;
    if (force) clearRetry();
    else if (Date.now() < nextRetryAt) return;
    if (!navigator.onLine) { status('Нет сети. Прогресс сохранён на устройстве и отправится после подключения.'); return; }
    if (busy) { queuedCheck = true; return; }
    lastCheck = Date.now();
    await guarded(() => upload(false));
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(check, 1000);
  }
  document.addEventListener('DOMContentLoaded', async () => {
    paint();
    if (!configured()) {
      status('Подключение ещё не настроено. Прогресс хранится на этом устройстве.');
      byId('cloudLoginForm').querySelector('button').disabled = true;
      byId('cloudGoogle').disabled = true;
      return;
    }
    // Supabase returns the session in the URL fragment.
    const params = new URLSearchParams(location.hash.slice(1));
    const query = new URLSearchParams(location.search || '');
    const oauthError = params.has('error') || params.has('error_description') || query.has('error') || query.has('error_description');
    if (oauthError) {
      for (const key of ['error','error_code','error_description']) query.delete(key);
      history.replaceState(null, '', location.pathname + (query.toString() ? '?' + query.toString() : ''));
      status('Вход Google не завершён. Проверь настройки Google в Supabase и попробуй снова.');
      byId('statsBtn')?.click();
    }
    if (params.has('access_token')) {
      const access = params.get('access_token'), refresh = params.get('refresh_token');
      history.replaceState(null, '', location.pathname + location.search);
      try {
        const user = await request('/auth/v1/user', {}, access);
        saveAuth({ access_token: access, refresh_token: refresh, expires_in: Number(params.get('expires_in')), user });
        paint();
        byId('statsBtn')?.click();
      } catch { status('Не удалось завершить вход. Запроси новую ссылку.'); }
    }
    byId('cloudGoogle').addEventListener('click', () => {
      const redirect = location.origin + location.pathname.replace(/index\.html$/, '');
      const url = new URL(config.url + '/auth/v1/authorize');
      url.searchParams.set('provider', 'google');
      url.searchParams.set('redirect_to', redirect);
      location.assign(url.href);
    });
    byId('cloudLoginForm').addEventListener('submit', event => {
      event.preventDefault();
      guarded(async () => {
        const email = byId('cloudEmail').value.trim();
        await request('/auth/v1/otp?redirect_to=' + encodeURIComponent(location.origin + location.pathname.replace(/index\.html$/, '')), {
          method: 'POST', body: JSON.stringify({ email, create_user: true })
        });
        status('Ссылка для входа отправлена на почту.');
      });
    });
    byId('cloudUpload').addEventListener('click', () => {
      if (confirm('Заменить облачный прогресс данными этого устройства?')) guarded(() => upload(true));
    });
    byId('cloudMerge')?.addEventListener('click', () => guarded(async () => {
      const { row, user } = await remote();
      const owner = read(ownerKey) || read(baselineKey)?.user;
      if (owner && owner !== user) return;
      if (!row || !valid(row.data)) { status('В облаке нет подходящих данных.'); return; }
      if (!confirm('Объединить статистику? Счётчики сложатся. Если ответы уже совпадают, они будут посчитаны дважды. Резервные копии сохранятся на устройстве.')) return;
      const local = snapshot();
      const hash = await digest(row.data);
      ensureAccount(user);
      write('cscaCloudMergeBackupV1', { local, cloud: row.data });
      await stageDownload(mergeIndependent(local, row.data), row, hash, user);
    }));
    byId('cloudDownload').addEventListener('click', () => guarded(async () => {
      const { row, user } = await remote();
      if (!row || !valid(row.data)) { status('В облаке пока нет подходящего прогресса.'); return; }
      if (!confirm('Заменить прогресс этого устройства облачным? Локальная копия будет сохранена как резервная.')) return;
      await stageDownload(row.data, row, await digest(row.data), user);
    }));
    byId('cloudLogout').addEventListener('click', () => guarded(async () => {
      clearRetry();
      const access = auth?.access_token;
      auth = null;
      localStorage.removeItem(sessionKey);
      localStorage.removeItem(baselineKey);
      status('Выход выполнен. Прогресс на устройстве сохранён.');
      if (access) request('/auth/v1/logout?scope=local', { method: 'POST', keepalive: true }, access).catch(() => {});
    }));
    byId('cloudRetry').addEventListener('click', () => check(true));
    if (auth) check();
  });
  window.addEventListener('csca-progress-saved', event => { if (keys.includes(event.detail) && auth) schedule(); });
  window.addEventListener('online', () => check(true));
  window.addEventListener('focus', () => { if (Date.now() - lastCheck > 3000) check(true); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' || !busy) check();
  });
  window.addEventListener('storage', event => {
    if (event.key === sessionKey) { auth = read(sessionKey); paint(); }
  });
  setInterval(() => { if (document.visibilityState === 'visible') check(); }, 10000);
})();

