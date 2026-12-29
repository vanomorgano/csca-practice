(() => {
  'use strict';
  const config = window.CSCA_SYNC_CONFIG || {};
  const keys = ['cscaStats','cscaTimingStats','cscaWrong','cscaDeferred','cscaQuestionLanguage',
    'cscaReviewSchedule','cscaFavorites','cscaFormulaFavorites','cscaExamHistory',
    'cscaEnglishWordStats','cscaEnglishWordReview','cscaFormulaRecall','cscaDailyPlan',
    'cscaDailyStats','cscaActiveSession','cscaSessionsByMode','cscaQuestionNotes','cscaQuestionReports'];
  const optionalKeys = ['cscaAttemptHistory','cscaSavedWords','cscaExamDate','cscaTrainingTransfer','cscaLocalTransfer','cscaLearningSize','cscaOfficialResults'];
  keys.push(...optionalKeys);
  const sessionKey = 'cscaCloudAuthV1', baselineKey = 'cscaCloudBaselineV1';
  const pendingKey = 'cscaCloudPendingV1', backupKey = 'cscaCloudBackupV1';
  const ownerKey = 'cscaCloudOwnerV1';
  const verifierKey = 'cscaCloudPkceV1';
  const examDateKey = 'cscaExamDate';
  const dailyPlanKey = 'cscaDailyPlan';
  const deviceKeys = new Set(['cscaQuestionLanguage', 'cscaDailyPlan', 'cscaActiveSession', 'cscaSessionsByMode', 'cscaQuestionNotes', 'cscaQuestionReports','cscaLocalTransfer','cscaLearningSize']);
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
    put('cscaDailyStats', combineMap(da,db,(x,y) => counters(x,y,['done','correct','count','totalMs'])));
    const [wa, wb] = pair('cscaEnglishWordStats');
    put('cscaEnglishWordStats', combineMap(wa,wb,(x,y) => counters(x,y,['seen','correct'])));
    for (const key of ['cscaWrong','cscaDeferred','cscaFavorites','cscaFormulaFavorites','cscaSavedWords']) {
      const x = parsed(local,key,[]), y = parsed(cloud,key,[]);
      put(key,[...new Set([...(Array.isArray(x)?x:[]),...(Array.isArray(y)?y:[])])]);
    }
    for (const key of ['cscaReviewSchedule','cscaEnglishWordReview','cscaFormulaRecall','cscaQuestionNotes']) {
      const [x,y] = pair(key);
      put(key,{ ...y, ...x });
    }
    const [attemptsLocal, attemptsCloud] = pair('cscaAttemptHistory');
    put('cscaAttemptHistory', combineMap(attemptsLocal, attemptsCloud, (left, right) => {
      const entries = [...(Array.isArray(right) ? right : []), ...(Array.isArray(left) ? left : [])];
      return [...new Map(entries.filter(entry => entry?.key).map(entry => [entry.key, entry])).values()]
        .sort((a, b) => b.date - a.date).slice(0, 20);
    }));
    if (local.values.cscaExamDate != null) result.values.cscaExamDate = local.values.cscaExamDate;
    const localTransfer = parsed(local, 'cscaTrainingTransfer', null);
    const cloudTransfer = parsed(cloud, 'cscaTrainingTransfer', null);
    if ((localTransfer?.expires || 0) > (cloudTransfer?.expires || 0)) put('cscaTrainingTransfer', localTransfer);
    const history = [...(Array.isArray(parsed(local,'cscaExamHistory',[])) ? parsed(local,'cscaExamHistory',[]) : []),
      ...(Array.isArray(parsed(cloud,'cscaExamHistory',[])) ? parsed(cloud,'cscaExamHistory',[]) : [])];
    put('cscaExamHistory', [...new Map(history.map((entry,i) => [entry?.startedAt ?? 'unknown-'+i, entry])).values()]
      .sort((x,y) => (y?.startedAt || 0)-(x?.startedAt || 0)).slice(0,30));
    const officialResults = new Map();
    for (const data of [cloud, local]) {
      const records = parsed(data, 'cscaOfficialResults', []);
      if (!Array.isArray(records)) continue;
      for (const record of records) {
        if (typeof record?.id !== 'string' || !Number.isFinite(record.updatedAt)) continue;
        const previous = officialResults.get(record.id);
        if (!previous || record.updatedAt > previous.updatedAt) officialResults.set(record.id, record);
      }
    }
    if (officialResults.size) put('cscaOfficialResults', [...officialResults.values()]);
    // Keep this device's current session and preferences.
    for (const key of ['cscaQuestionLanguage','cscaDailyPlan','cscaActiveSession','cscaSessionsByMode','cscaQuestionReports','cscaLocalTransfer','cscaLearningSize']) {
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

  // Keep a signed-out account's local copy separate from the next account.
  // This protects the app UI on shared browsers; device access can still read storage.
  const vaultKey = user => 'cscaCloudAccountVaultV1:' + user;
  function vaultEntries(user) {
    const vault = read(vaultKey(user));
    if (Array.isArray(vault)) return vault.filter(entry => valid(entry?.data));
    return valid(vault?.data) ? [vault] : [];
  }
  function parkLocal(user) {
    if (!user) return;
    const entries = vaultEntries(user);
    const entry = { data: snapshot(), baseline: read(baselineKey),
      backup: read(backupKey), mergeBackup: read('cscaCloudMergeBackupV1') };
    if (entries.length && JSON.stringify(entries[entries.length - 1].data) === JSON.stringify(entry.data)) {
      entries[entries.length - 1] = { ...entry, restored: false };
    } else entries.push(entry);
    write(vaultKey(user), entries);
    for (const key of [...keys, baselineKey, ownerKey, pendingKey, backupKey, 'cscaCloudMergeBackupV1']) {
      localStorage.removeItem(key);
    }
  }
  function restoreVault(user) {
    const entries = vaultEntries(user);
    let index = entries.length - 1;
    while (index >= 0 && entries[index].restored) index--;
    if (index < 0) return false;
    const vault = entries[index];
    write(backupKey, snapshot());
    for (const key of keys) {
      const value = vault.data.values[key];
      if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, value);
    }
    if (vault.baseline?.user === user) write(baselineKey, vault.baseline);
    else localStorage.removeItem(baselineKey);
    write(ownerKey, user);
    entries[index] = { ...vault, restored: true };
    write(vaultKey(user), entries);
    return true;
  }
  try {
    const previousOwner = read(ownerKey) || read(baselineKey)?.user;
    if (!read(sessionKey) && previousOwner) parkLocal(previousOwner);
  } catch { /* Keep the original data if browser storage is unavailable. */ }

  let auth = read(sessionKey), busy = false, timer, queuedCheck = false;
  let retryTimer = null, retryAttempt = 0, nextRetryAt = 0;
  let socket = null, heartbeat = null, reconnect = null, joinTimeout = null;
  let connectionGeneration = 0, reconnectAttempt = 0, deferredRemote = false, notifiedRevision = 0;
  let trainingSuspended = false, dailyPlanDeferred = false, examDateDeferred = false;
  const byId = id => document.getElementById(id);
  const configured = () => Boolean(config.url && config.publishableKey);
  function status(message) {
    const element = byId('cloudStatus');
    if (element && element.textContent !== message) element.textContent = message;
  }
  function setText(element, value) {
    if (element && element.textContent !== value) element.textContent = value;
  }
  function setFlag(element, property, value) {
    if (element && element[property] !== value) element[property] = value;
  }
  function paint() {
    if (!byId('cloudLoginForm')) return;
    setFlag(byId('cloudEmailOption'), 'hidden', Boolean(auth));
    setFlag(byId('cloudControls'), 'hidden', !auth);
    setFlag(byId('cloudGoogle'), 'hidden', Boolean(auth));
    setText(byId('cloudAccount'), auth?.user?.email || 'Вход выполнен');
    if (!auth) setFlag(byId('cloudRetry'), 'hidden', true);
    const owner = read(ownerKey) || read(baselineKey)?.user;
    setFlag(byId('cloudUpload'), 'disabled', Boolean(auth && owner && owner !== auth.user?.id));
    setFlag(byId('cloudRestore'), 'hidden', !auth || !vaultEntries(auth.user.id).some(entry => !entry.restored));
  }
  async function digest(data, sharedOnly = false) {
    const included = keys.filter(key => (!sharedOnly || !deviceKeys.has(key)) &&
      (!optionalKeys.includes(key) || (data.values[key] != null && data.values[key] !== 'null')));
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
  const base64url = bytes => btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function makeChallenge() {
    const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    write(verifierKey, { verifier, createdAt: Date.now() });
    return challenge;
  }
  function saveAuth(data) {
    if (!data?.user?.id || !data.access_token || !data.refresh_token) throw new Error('Войди снова.');
    const owner = read(ownerKey) || read(baselineKey)?.user;
    let changed = false;
    if (owner && owner !== data.user.id) { parkLocal(owner); changed = true; }
    const local = snapshot();
    const hasSession = Boolean(parsed(local, 'cscaActiveSession', null) || parsed(local, 'cscaSessionsByMode', null));
    const hasReports = (parsed(local, 'cscaQuestionReports', []) || []).length > 0;
    if (!auth && !hasProgress(local) && !hasSession && !hasReports && restoreVault(data.user.id)) changed = true;
    auth = {
      access_token: data.access_token, refresh_token: data.refresh_token,
      expires_at: data.expires_at || Math.floor(Date.now()/1000) + (data.expires_in || 3600),
      user: { id: data.user.id, email: data.user.email }
    };
    write(sessionKey, auth);
    if (changed) window.dispatchEvent(new CustomEvent('csca-cloud-applied'));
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
    const rows = await request('/rest/v1/csca_progress?select=revision,data&user_id=eq.' + encodeURIComponent(user), {}, access);
    ensureAccount(user);
    return { row: rows[0] || null, access, user };
  }
  const canWriteWithoutFullCopy = data => Boolean(data?.values) &&
    Object.keys(data.values).every(key => keys.includes(key)) &&
    [...deviceKeys].every(key => key === dailyPlanKey || data.values[key] == null);
  const examDate = data => data?.values?.[examDateKey] ?? null;
  const cloudPlan = data => data?.values?.[dailyPlanKey] ?? null;
  function cloudCopy(data, previous = null) {
    const result = { format: 1, values: { ...previous?.values, ...data.values } };
    for (const key of deviceKeys) result.values[key] = previous?.values?.[key] ?? null;
    for (const key of optionalKeys) if (result.values[key] == null) delete result.values[key];
    return result;
  }
  function rememberBaseline(baseline) {
    const latest = read(baselineKey);
    // Another tab may already have acknowledged a newer revision.
    if (latest?.user === baseline.user && latest.revision > baseline.revision) return;
    write(baselineKey, baseline);
    write(ownerKey, baseline.user);
    if (notifiedRevision <= baseline.revision) deferredRemote = false;
  }
  // Most checks need only a revision number. If the last cloud copy contained
  // no device-only values, an unchanged revision also allows a guarded write
  // without downloading the entire copy first.
  async function fastCheck() {
    const user = auth?.user?.id, base = read(baselineKey);
    const owner = read(ownerKey) || base?.user;
    if (!user || base?.user !== user || owner !== user ||
        !Number.isSafeInteger(base.revision) || !base.sharedHash) return false;
    const data = snapshot();
    const sharedHash = await digest(data, true);
    ensureAccount(user);
    if (sharedHash === base.sharedHash) {
      const access = await token();
      const rows = await request('/rest/v1/csca_progress?select=revision&user_id=eq.' + encodeURIComponent(user), {}, access);
      ensureAccount(user);
      if (rows[0]?.revision !== base.revision) return false;
      if (base.cloudExamDate === undefined) rememberBaseline({ ...base, cloudExamDate: examDate(data) });
      deferredRemote = notifiedRevision > base.revision;
      status('Прогресс синхронизирован.');
      return true;
    }
    if (!base.safeFastWrite) return false;
    const hash = await digest(data);
    const access = await token();
    ensureAccount(user);
    const revision = base.revision + 1;
    const result = await request('/rest/v1/csca_progress?revision=eq.' + base.revision +
      '&user_id=eq.' + encodeURIComponent(user) + '&select=revision', {
      method: 'PATCH', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ revision, data: cloudCopy(data, { values: { [dailyPlanKey]: base.cloudDailyPlan } }) })
    }, access);
    ensureAccount(user);
    // A competing write won. Fall back to the full conflict resolution path.
    if (!result?.length) return false;
    rememberBaseline({ ...base, user, revision, hash, sharedHash, cloudExamDate: examDate(data), safeFastWrite: true });
    status('Прогресс сохранён в облаке.');
    return true;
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
      ['cscaWrong','cscaDeferred','cscaFavorites','cscaFormulaFavorites','cscaExamHistory','cscaSavedWords','cscaOfficialResults'].some(key => {
        const value = parsed(data,key,[]); return Array.isArray(value) && value.length > 0;
      }) || Boolean(parsed(data,'cscaExamDate',null)) ||
      ['cscaQuestionNotes','cscaFormulaRecall','cscaReviewSchedule','cscaAttemptHistory','cscaTrainingTransfer'].some(key => Object.keys(object(parsed(data,key,{}))).length > 0);
  }
  function trainingOpen() {
    return Boolean(document.querySelector('#practiceView:not([hidden]), #englishView:not([hidden])'));
  }
  function safeToApply() {
    return !trainingOpen() && !document.querySelector('dialog[open]') &&
      !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  }
  async function stageDownload(data, row, accessHash, user, automatic = false, expectedShared = '') {
    ensureAccount(user);
    if (automatic && !safeToApply()) {
      deferredRemote = true;
      status('В облаке новый прогресс. Он загрузится после выхода из тренировки.');
      return;
    }
    const incoming = { format: data.format, values: { ...data.values } };
    for (const key of deviceKeys) {
      const local = localStorage.getItem(key);
      if (automatic || local !== null) incoming.values[key] = local;
    }
    const sharedHash = await digest(row.data, true);
    ensureAccount(user);
    if (automatic && !safeToApply()) { deferredRemote = true; return; }
    const baseline = { user, revision: row.revision, hash: accessHash, sharedHash, cloudDailyPlan: cloudPlan(row.data), cloudExamDate: examDate(row.data),
      safeFastWrite: canWriteWithoutFullCopy(row.data) };
    if (automatic) {
      // A user may have answered while the network or hash calculation was in flight.
      const currentHash = await digest(snapshot(), true);
      ensureAccount(user);
      if (!safeToApply() || currentHash !== expectedShared) {
        deferredRemote = true;
        return;
      }
      const previous = snapshot();
      write(backupKey, previous);
      try {
        for (const key of keys) {
          if (deviceKeys.has(key)) continue;
          const value = incoming.values[key];
          if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, value);
        }
        write(baselineKey, baseline);
        write(ownerKey, user);
      } catch (error) {
        for (const key of keys) {
          try {
            const value = previous.values[key];
            if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, value);
          } catch { /* The backup remains available. */ }
        }
        throw error;
      }
      deferredRemote = false;
      window.dispatchEvent(new CustomEvent('csca-cloud-applied'));
      status('Прогресс обновлён из облака.');
      return;
    }
    write(backupKey, snapshot());
    write(pendingKey, { data: incoming, baseline });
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
    if (document.visibilityState === 'hidden') {
      status('Прогресс сохранён на устройстве. Проверю облако при возвращении на сайт.');
      return;
    }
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
          rememberBaseline({ user, revision: row.revision, hash, sharedHash, cloudDailyPlan: cloudPlan(row.data), cloudExamDate: examDate(row.data),
            safeFastWrite: canWriteWithoutFullCopy(row.data) });
          status('Прогресс синхронизирован.'); return;
        }
        if (!hasProgress(data)) return stageDownload(row.data, row, cloudHash, user, true, sharedHash);
        showMerge(true);
        status('На устройстве и в облаке есть разные данные. Объедини их или выбери копию вручную.'); return { row, access, user };
      }
      if (row?.revision !== base.revision) {
        let onlyCloudPlanChanged = false;
        if (row && valid(row.data)) {
          const cloudSharedHash = await digest(row.data, true);
          ensureAccount(user);
          if (sharedHash === cloudSharedHash) {
            rememberBaseline({ user, revision: row.revision, hash, sharedHash, cloudDailyPlan: cloudPlan(row.data), cloudExamDate: examDate(row.data),
              safeFastWrite: canWriteWithoutFullCopy(row.data) });
            status('Прогресс синхронизирован.'); return;
          }
          if (hash === base.hash || (base.sharedHash && sharedHash === base.sharedHash)) {
            await stageDownload(row.data, row, await digest(row.data), user, true, sharedHash);
            return { row, access, user };
          }
          onlyCloudPlanChanged = cloudSharedHash === base.sharedHash;
          if (!onlyCloudPlanChanged && base.cloudExamDate !== undefined && examDate(row.data) !== base.cloudExamDate) {
            const previousCloud = { ...row.data, values: { ...row.data.values, [examDateKey]: base.cloudExamDate } };
            if (await digest(previousCloud, true) === base.sharedHash) {
              return { row, access, user };
            }
          }
        }
        if (!onlyCloudPlanChanged) {
          showMerge(false);
          status('В облаке есть изменения. Выбери загрузку или сохранение вручную.');
          return { row, access, user };
        }
      }
      if (hash === base.hash || sharedHash === base.sharedHash) {
        if (!base.sharedHash) write(baselineKey, { ...base, sharedHash });
        status('Прогресс синхронизирован.'); return;
      }
    }
    const revision = (row?.revision || 0) + 1;
    // Device-only data must never be newly uploaded. Preserve any legacy cloud
    // values until the user explicitly chooses to replace them.
    const cloudData = cloudCopy(data, row?.data);
    const body = JSON.stringify(row ? { revision, data: cloudData } : { user_id: user, revision, data: cloudData });
    const result = row
      ? await request('/rest/v1/csca_progress?revision=eq.' + row.revision + '&user_id=eq.' + encodeURIComponent(user), { method: 'PATCH', headers: { Prefer: 'return=representation' }, body }, access)
      : await request('/rest/v1/csca_progress', { method: 'POST', headers: { Prefer: 'return=representation' }, body }, access);
    if (!result?.length) throw new Error('Данные изменились на другом устройстве. Повтори проверку.');
    ensureAccount(user);
    rememberBaseline({ user, revision, hash, sharedHash, cloudDailyPlan: cloudPlan(cloudData), cloudExamDate: examDate(cloudData), safeFastWrite: canWriteWithoutFullCopy(cloudData) });
    status('Прогресс сохранён в облаке.');
  }
  function parsePlan(raw) {
    try { return JSON.parse(raw); } catch { return null; }
  }
  async function syncDailyPlan(latest = null) {
    const user = auth?.user?.id, plans = window.CSCADailyPlan;
    let base = read(baselineKey);
    if (!plans || !user || base?.user !== user || (read(ownerKey) || user) !== user) return;
    if (latest && (latest.user !== user || !valid(latest.row?.data))) return;
    // Older versions kept plans on the device. Read the current copy once
    // before enabling the small, revision-checked writes used below.
    if (!latest && !Object.prototype.hasOwnProperty.call(base, 'cloudDailyPlan')) {
      const { row } = await remote();
      if (!row || row.revision !== base.revision || !valid(row.data)) return;
      base = { ...base, cloudDailyPlan: cloudPlan(row.data), cloudExamDate: examDate(row.data), safeFastWrite: canWriteWithoutFullCopy(row.data) };
      rememberBaseline(base);
    }
    const raw = localStorage.getItem(dailyPlanKey);
    const cloudRaw = latest ? cloudPlan(latest.row.data) : base.cloudDailyPlan;
    if (raw === cloudRaw) { dailyPlanDeferred = false; return; }
    const local = parsePlan(raw), cloud = parsePlan(cloudRaw);
    // A device with an earlier local date must not replace a newer day's plan.
    if (plans.valid(local) && plans.valid(cloud) && plans.dayNumber(local.date) < plans.dayNumber(cloud.date)) return;
    const merged = plans.merge(local, cloud);
    if (!merged) return;
    const mergedRaw = JSON.stringify(merged);
    if (mergedRaw !== cloudRaw) {
      // The progress row is replaced as a whole by the API. Fetch it first
      // and use its revision so concurrent answers cannot be overwritten.
      const { row, access } = latest || await remote();
      ensureAccount(user);
      if (!row || !valid(row.data)) return;
      if (!latest && row.revision !== base.revision) { queuedCheck = true; return; }
      if (localStorage.getItem(dailyPlanKey) !== raw) { queuedCheck = true; return; }
      const revision = row.revision + 1;
      const data = { ...row.data, values: { ...row.data.values, [dailyPlanKey]: mergedRaw } };
      const result = await request('/rest/v1/csca_progress?revision=eq.' + row.revision +
        '&user_id=eq.' + encodeURIComponent(user) + '&select=revision', {
        method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ revision, data })
      }, access);
      ensureAccount(user);
      if (!result?.length) { queuedCheck = true; return; }
      if (row.revision === base.revision) {
        rememberBaseline({ ...base, revision, cloudDailyPlan: mergedRaw, safeFastWrite: canWriteWithoutFullCopy(data) });
      }
    }
    ensureAccount(user);
    // Never replace a plan edited while the request was in flight.
    if (localStorage.getItem(dailyPlanKey) !== raw) { queuedCheck = true; return; }
    if (!safeToApply()) { dailyPlanDeferred = true; return; }
    dailyPlanDeferred = false;
    if (raw !== mergedRaw) {
      localStorage.setItem(dailyPlanKey, mergedRaw);
      window.dispatchEvent(new CustomEvent('csca-daily-plan-applied'));
    }
  }
  async function reconcileExamDate({ row, access, user }) {
    ensureAccount(user);
    if (!row || !valid(row.data)) return;
    const base = read(baselineKey);
    const owner = read(ownerKey) || base?.user;
    if (owner && owner !== user) return;
    const local = localStorage.getItem(examDateKey);
    const cloud = examDate(row.data);
    if (local === cloud && base?.cloudExamDate === cloud) { examDateDeferred = false; return; }
    const previous = base?.cloudExamDate;
    const pushLocal = base?.user === user && local !== null && local !== cloud &&
      (previous === undefined ? cloud === null : local !== previous);
    if (pushLocal) {
      // Read and replace just this field under the same revision check as progress.
      const revision = row.revision + 1;
      const data = { ...row.data, values: { ...row.data.values, [examDateKey]: local } };
      const result = await request('/rest/v1/csca_progress?revision=eq.' + row.revision +
        '&user_id=eq.' + encodeURIComponent(user) + '&select=revision', {
        method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ revision, data })
      }, access);
      ensureAccount(user);
      if (!result?.length) { queuedCheck = true; return true; }
      // Leave the baseline intact until the next check reconciles progress.
      queuedCheck = true;
      return true;
    }
    if (!owner && local !== null) return;
    if (cloud === null && previous === undefined) return;
    if (!safeToApply()) { examDateDeferred = true; return; }
    if (localStorage.getItem(examDateKey) !== local) { queuedCheck = true; return; }
    examDateDeferred = false;
    if (cloud === null) localStorage.removeItem(examDateKey);
    else localStorage.setItem(examDateKey, cloud);
    if (base?.user === user && previous !== undefined && cloud !== previous) {
      const priorCloud = { ...row.data, values: { ...row.data.values, [examDateKey]: previous } };
      if (await digest(priorCloud, true) === base.sharedHash &&
          read(baselineKey)?.revision === base.revision) {
        const hash = await digest(row.data);
        const sharedHash = await digest(row.data, true);
        ensureAccount(user);
        rememberBaseline({ ...base, revision: row.revision, hash, sharedHash, cloudExamDate: cloud,
          cloudDailyPlan: cloudPlan(row.data), safeFastWrite: canWriteWithoutFullCopy(row.data) });
        queuedCheck = true;
      }
    }
    window.dispatchEvent(new CustomEvent('csca-exam-date-applied'));
  }
  async function check(force = false) {
    if (!auth || !configured()) return;
    if (force) clearRetry();
    else if (Date.now() < nextRetryAt) return;
    if (!navigator.onLine) { status('Нет сети. Прогресс сохранён на устройстве и отправится после подключения.'); return; }
    if (busy) { queuedCheck = true; return; }
    await guarded(async () => {
      const latest = await fastCheck() ? null : await upload(false);
      if (latest && await reconcileExamDate(latest)) return;
      await syncDailyPlan(latest);
    });
  }
  function schedule() {
    clearTimeout(timer);
    if (document.visibilityState === 'hidden') { timer = null; return; }
    timer = setTimeout(() => { timer = null; check(); }, 1000);
  }
  // The socket only carries revision notifications. Data is fetched through the
  // authenticated REST API, and messages never authorize a write by themselves.
  function stopSocket() {
    connectionGeneration++;
    clearInterval(heartbeat); heartbeat = null;
    clearTimeout(reconnect); reconnect = null;
    clearTimeout(joinTimeout); joinTimeout = null;
    const old = socket; socket = null;
    if (old) { old.onclose = null; old.close(); }
  }
  function reconnectLater() {
    if (!auth || document.visibilityState === 'hidden' || !navigator.onLine || reconnect) return;
    const delay = [2000, 5000, 15000, 30000, 60000][Math.min(reconnectAttempt++, 4)];
    reconnect = setTimeout(() => { reconnect = null; connectSocket(); }, delay);
  }
  async function connectSocket() {
    if (!auth || !configured() || !navigator.onLine || document.visibilityState === 'hidden' ||
        socket || typeof WebSocket === 'undefined') return;
    if (trainingOpen()) { trainingSuspended = true; return; }
    const user = auth.user.id;
    const generation = ++connectionGeneration;
    try {
      let access = await token();
      ensureAccount(user);
      if (generation !== connectionGeneration || document.visibilityState === 'hidden') return;
      const url = new URL(config.url + '/realtime/v1/websocket');
      url.protocol = 'wss:';
      url.searchParams.set('apikey', config.publishableKey);
      url.searchParams.set('vsn', '1.0.0');
      const ws = new WebSocket(url.href);
      socket = ws;
      const topic = 'realtime:csca-progress:' + user;
      let ref = 0, joined = false, awaitingHeartbeat = false;
      const send = (event, payload, target = topic) => {
        if (ws.readyState !== 1) return;
        const id = String(++ref);
        ws.send(JSON.stringify({ topic: target, event, payload, ref: id,
          join_ref: target === topic ? '1' : null }));
      };
      const failed = () => {
        if (socket !== ws) return;
        stopSocket();
        reconnectLater();
      };
      joinTimeout = setTimeout(failed, 15000);
      ws.onopen = () => send('phx_join', {
        config: { private: true, broadcast: { ack: false, self: false },
          presence: { enabled: false }, postgres_changes: [] },
        access_token: access
      });
      ws.onmessage = event => {
        if (socket !== ws || typeof event.data !== 'string') return;
        let message;
        try { message = JSON.parse(event.data); } catch { return; }
        if (message.topic === 'phoenix' && message.event === 'phx_reply') {
          awaitingHeartbeat = false; return;
        }
        if (message.topic !== topic) return;
        if (message.event === 'phx_reply' && message.ref === '1') {
          if (message.payload?.status !== 'ok') { failed(); return; }
          joined = true; reconnectAttempt = 0;
          clearTimeout(joinTimeout); joinTimeout = null;
          // Recover changes missed while disconnected.
          check();
          heartbeat = setInterval(async () => {
            if (socket !== ws) return;
            if (awaitingHeartbeat) { failed(); return; }
            awaitingHeartbeat = true;
            send('heartbeat', {}, 'phoenix');
            try {
              const renewed = await token();
              ensureAccount(user);
              if (socket === ws && renewed !== access) {
                send('access_token', { access_token: renewed });
                access = renewed;
              }
            } catch { failed(); }
          }, 20000);
        } else if (joined && message.event === 'broadcast' &&
          message.payload?.event === 'progress_changed') {
          const revision = message.payload?.payload?.revision;
          const base = read(baselineKey);
          if (Number.isSafeInteger(revision) && (base?.user !== user || revision > base.revision)) {
            notifiedRevision = Math.max(notifiedRevision, revision);
            deferredRemote = true;
            if (safeToApply()) check();
            else status('В облаке новый прогресс. Он загрузится после выхода из тренировки.');
          }
        } else if (message.event === 'phx_error' || message.event === 'phx_close') failed();
      };
      ws.onclose = failed;
      ws.onerror = failed;
    } catch { if (generation === connectionGeneration) reconnectLater(); }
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
    if (query.has('code')) {
      const code = query.get('code');
      query.delete('code');
      history.replaceState(null, '', location.pathname + (query.toString() ? '?' + query.toString() : ''));
      const proof = read(verifierKey);
      localStorage.removeItem(verifierKey);
      try {
        if (!proof?.verifier || Date.now() - proof.createdAt > 10 * 60 * 1000) throw new Error('Войди через Google ещё раз.');
        const result = await request('/auth/v1/token?grant_type=pkce', {
          method: 'POST', body: JSON.stringify({ auth_code: code, code_verifier: proof.verifier })
        });
        saveAuth(result);
        paint();
        byId('statsBtn')?.click();
      } catch { status('Не удалось завершить вход. Войди через Google ещё раз.'); }
    }
    // Older email links and sessions may still use the fragment flow.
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
    byId('cloudGoogle').addEventListener('click', async () => {
      const button = byId('cloudGoogle');
      if (button.disabled) return;
      button.disabled = true;
      try {
      const challenge = await makeChallenge();
      const redirect = location.origin + location.pathname.replace(/index\.html$/, '');
      const url = new URL(config.url + '/auth/v1/authorize');
      url.searchParams.set('provider', 'google');
      url.searchParams.set('redirect_to', redirect);
      url.searchParams.set('code_challenge', challenge);
      url.searchParams.set('code_challenge_method', 's256');
      location.assign(url.href);
      } catch {
        button.disabled = false;
        status('Не удалось подготовить безопасный вход. Проверь доступ к хранилищу браузера.');
      }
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
      if (confirm('Заменить облачный прогресс данными этого устройства?')) guarded(async () => {
        await upload(true);
        await syncDailyPlan();
      });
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
    byId('cloudRestore')?.addEventListener('click', () => guarded(async () => {
      const user = auth?.user?.id;
      if (!user || !confirm('Восстановить сохранённую на устройстве копию? Текущий прогресс будет заменён.')) return;
      ensureAccount(user);
      if (!restoreVault(user)) { status('Копия не найдена.'); return; }
      window.dispatchEvent(new CustomEvent('csca-cloud-applied'));
      status('Копия восстановлена. Проверяю облачный прогресс.');
      schedule();
    }));
    byId('cloudLogout').addEventListener('click', () => guarded(async () => {
      clearRetry();
      stopSocket();
      const access = auth?.access_token, user = auth?.user?.id;
      // Do not discard local progress if the browser cannot save the private copy.
      parkLocal(read(ownerKey) || read(baselineKey)?.user || user);
      auth = null;
      localStorage.removeItem(sessionKey);
      localStorage.removeItem(baselineKey);
      status('Выход выполнен. Прогресс на устройстве сохранён.');
      if (access) request('/auth/v1/logout?scope=local', { method: 'POST', keepalive: true }, access).catch(() => {});
      location.reload();
    }));
    byId('cloudRetry').addEventListener('click', () => check(true));
    if (auth) { check(); connectSocket(); }
  });
  window.addEventListener('csca-progress-saved', event => {
    if (auth && (event.detail === dailyPlanKey || (keys.includes(event.detail) && !deviceKeys.has(event.detail)))) schedule();
  });
  window.addEventListener('csca-view-active', () => {
    trainingSuspended = true;
    stopSocket();
  });
  window.addEventListener('csca-view-idle', () => {
    if (trainingSuspended && !trainingOpen()) {
      trainingSuspended = false;
      if (auth) { check(); connectSocket(); }
    } else if ((deferredRemote || dailyPlanDeferred || examDateDeferred) && auth && safeToApply()) check();
  });
  window.addEventListener('online', () => { check(true); connectSocket(); });
  window.addEventListener('offline', stopSocket);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      stopSocket();
      clearRetry();
      // Flush a pending local change if the browser still permits network work.
      if (auth && timer) { clearTimeout(timer); timer = null; check(); }
    } else {
      check(true);
      connectSocket();
    }
  });
  document.addEventListener('focusout', () => {
    if (deferredRemote || dailyPlanDeferred || examDateDeferred) setTimeout(() => { if (safeToApply()) check(); }, 0);
  });
  window.addEventListener('storage', event => {
    if (event.key === sessionKey) {
      const previousUser = auth?.user?.id;
      stopSocket(); auth = read(sessionKey);
      // Other tabs may still hold the previous account's data in memory.
      if (previousUser && previousUser !== auth?.user?.id) { location.reload(); return; }
      paint();
      if (auth) { check(); connectSocket(); }
    } else if (event.key === dailyPlanKey && auth) {
      if (safeToApply()) {
        window.dispatchEvent(new CustomEvent('csca-daily-plan-applied'));
        schedule();
      } else dailyPlanDeferred = true;
    }
  });
})();
