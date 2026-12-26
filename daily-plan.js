// Shared daily-plan reconciliation. Keep task identities with completions so
// two independently generated plans cannot mark different work as completed.
(() => {
  'use strict';
  const taskIds = ['review', 'focus', 'practice', 'words'];
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  function dayNumber(date) {
    const match = typeof date === 'string' && /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(date);
    if (!match) return null;
    const [, y, m, d] = match.map(Number);
    const day = new Date(Date.UTC(y, m - 1, d));
    return day.getUTCFullYear() === y && day.getUTCMonth() === m - 1 && day.getUTCDate() === d
      ? day.getTime() : null;
  }
  function taskKey(value, id) {
    const plan = value?.plan;
    if (!record(plan)) return null;
    if (id === 'review') {
      const ids = Array.isArray(plan.reviewIds) ? [...new Set(plan.reviewIds.filter(x => typeof x === 'string'))].sort() : [];
      return ids.length ? JSON.stringify(['review', ids]) : null;
    }
    if (id === 'focus' || id === 'practice') {
      const topic = plan[id === 'focus' ? 'focusTopicId' : 'practiceTopicId'];
      return typeof topic === 'string' && topic ? JSON.stringify([id, topic]) : null;
    }
    if (id === 'words') return ['general', 'technical'].includes(plan.wordDeck) ? JSON.stringify([id, plan.wordDeck]) : null;
    return null;
  }
  function valid(value) {
    return record(value) && dayNumber(value.date) !== null && (record(value.plan) || value.plan == null);
  }
  function resetTime(value) {
    return Number.isSafeInteger(value?.resetAt) && value.resetAt > 0 ? value.resetAt : 0;
  }
  function completions(value) {
    const result = {};
    for (const id of taskIds) {
      const keys = new Set();
      const previous = value?.completionKeys?.[id];
      if (Array.isArray(previous)) for (const key of previous) if (typeof key === 'string' && key.length <= 100000) keys.add(key);
      const current = taskKey(value, id);
      if (current && Array.isArray(value?.completed) && value.completed.includes(id)) keys.add(current);
      if (keys.size) result[id] = [...keys].sort();
    }
    return result;
  }
  function merge(local, cloud) {
    if (!valid(local)) return valid(cloud) ? cloud : null;
    if (!valid(cloud)) return local;
    const localDay = dayNumber(local.date), cloudDay = dayNumber(cloud.date);
    if (localDay !== cloudDay) return localDay > cloudDay ? local : cloud;
    const localReset = resetTime(local), cloudReset = resetTime(cloud);
    if (localReset !== cloudReset) return localReset > cloudReset ? local : cloud;
    const a = completions(local), b = completions(cloud), completionKeys = {};
    for (const id of taskIds) {
      const values = [...new Set([...(a[id] || []), ...(b[id] || [])])].sort();
      if (values.length) completionKeys[id] = values;
    }
    const matches = value => taskIds.filter(id => {
      const key = taskKey(value, id);
      return key && completionKeys[id]?.includes(key);
    });
    // Choose each task separately. Work completed on either device stays
    // visible whenever the two plans have different topics or review sets.
    const plan = { ...(cloud.plan || local.plan || {}) };
    const fields = { review: 'reviewIds', focus: 'focusTopicId', practice: 'practiceTopicId', words: 'wordDeck' };
    for (const id of taskIds) {
      const localKey = taskKey(local, id), cloudKey = taskKey(cloud, id);
      const source = cloudKey && completionKeys[id]?.includes(cloudKey) ? cloud :
        localKey && completionKeys[id]?.includes(localKey) ? local : cloudKey ? cloud : local;
      if (source.plan && Object.prototype.hasOwnProperty.call(source.plan, fields[id])) plan[fields[id]] = source.plan[fields[id]];
    }
    const result = { date: cloud.date, plan: Object.keys(plan).length ? plan : undefined };
    result.completed = matches(result);
    if (localReset) result.resetAt = localReset;
    if (Object.keys(completionKeys).length) result.completionKeys = completionKeys;
    return result;
  }
  const api = { taskKey, merge, valid, dayNumber };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.CSCADailyPlan = api;
})();
