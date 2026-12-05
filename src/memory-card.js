// Selected implementation from SurfCore / fish-dev; see LICENSE and PROVENANCE.md.
const DAY_MS = 86_400_000;
const CLARITY_ORDER = Object.freeze(['vivid','clear','fuzzy','trace','forgotten']);
// Small fixture-only adapter. The full project's schema and IO are not shipped.
function normalizeMemoryCardConfig(input = {}) {
  const bounded = (key, fallback, min, max) =>
    Number.isFinite(input[key]) ? Math.max(min, Math.min(max, Math.round(input[key]))) : fallback;
  return { recentDays: bounded('recentDays', 7, 1, 60),
    fuzzyAfterDays: bounded('fuzzyAfterDays', 7, 0, 60),
    forgetAfterDays: bounded('forgetAfterDays', 60, 7, 365),
    minOwnerImportance: bounded('minOwnerImportance', 65, 50, 100),
    dailyHour: bounded('dailyHour', 4, 0, 23) };
}

function todayKey(now = Date.now()) {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function iso(now = Date.now()) {
  return new Date(now).toISOString();
}

function timeOf(value, fallback) {
  const t = typeof value === 'number' ? value : Date.parse(String(value ?? ''));
  return Number.isFinite(t) ? t : fallback;
}

function ownerImportant(record, cfg) {
  return record.tags.includes('owner') && record.importance >= cfg.minOwnerImportance;
}

/** 这条记忆“按人类规律”现在该有多清楚。 */
export function targetClarity(record, config = {}, now = Date.now()) {
  const cfg = normalizeMemoryCardConfig(config);
  if (record.pinned) return 'vivid';
  const ageDays = Math.max(0, (now - timeOf(record.createdAt, now)) / DAY_MS);
  const sinceSeenDays = Math.max(0, (now - timeOf(record.lastSeenAt, now)) / DAY_MS);
  // 「最初」是独立于「重要」的保护：标记为最初的记忆不会被彻底遗忘，最差保持清楚。
  const protectedInitial = record.isInitial === true;
  if (ageDays > cfg.forgetAfterDays && record.importance < 50 && !ownerImportant(record, cfg) && !protectedInitial) {
    return 'forgotten';
  }
  let retention = Number(record.importance) || 0;
  retention += Math.min(12, (Number(record.recallCount) || 0) * 2);
  if (ageDays <= cfg.recentDays) retention += 18;
  if (sinceSeenDays <= 2) retention += 8;
  const penaltyRate = ownerImportant(record, cfg) || protectedInitial ? 0.12 : 0.35;
  retention -= Math.min(80, Math.max(0, ageDays - cfg.fuzzyAfterDays) * penaltyRate);
  if (ownerImportant(record, cfg) || protectedInitial) retention = Math.max(retention, 55);
  if (ageDays <= cfg.recentDays) retention = Math.max(retention, 50);
  if (retention >= 68) return 'vivid';
  if (retention >= 46) return 'clear';
  if (retention >= 24) return 'fuzzy';
  if (retention >= 12) return 'trace';
  return 'forgotten';
}

/**
 * 每日遗忘整理：每条记忆最多向目标清晰度移动一格。
 * 返回是否有变化。一次只降一档，保证「渐渐模糊」而不是一次性消失。
 */
export function applyDailyDecay(card, config = {}, now = Date.now(), { force = false, steps = 1 } = {}) {
  const cfg = normalizeMemoryCardConfig(config);
  const today = todayKey(now);
  if (!force && card.lastDecayDate === today) return false;
  const passes = Math.max(1, Math.min(30, Math.round(Number(steps)) || 1));
  let changed = false;
  for (let pass = 0; pass < passes; pass += 1) {
    let passChanged = false;
    const keep = [];
    for (const record of card.records) {
      const current = CLARITY_ORDER.includes(record.clarity) ? record.clarity : 'clear';
      const currentIndex = CLARITY_ORDER.indexOf(current);
      const target = targetClarity(record, cfg, now);
      const targetIndex = CLARITY_ORDER.indexOf(target);
      if (targetIndex > currentIndex) {
        const next = CLARITY_ORDER[currentIndex + 1];
        if (next === 'forgotten') {
          card.stats.forgotten = (Number(card.stats.forgotten) || 0) + 1;
          passChanged = true;
          continue;
        }
        record.clarity = next;
        record.decaySteps = (Number(record.decaySteps) || 0) + 1;
        passChanged = true;
      } else if (targetIndex < currentIndex) {
        // 最近被重新提到 / 重要记忆：一天恢复一档。
        record.clarity = CLARITY_ORDER[currentIndex - 1];
        passChanged = true;
      }
      keep.push(record);
    }
    card.records = keep;
    if (!passChanged) break;
    changed = true;
  }
  card.lastDecayDate = today;
  if (changed) {
    card.stats.decayed = (Number(card.stats.decayed) || 0) + 1;
    card.stats.lastDecayAt = iso(now);
    card.updatedAt = iso(now);
  }
  return changed;
}

/** 两次维护之间隔了几天（用于「DSH 关了一周」的补跑；最多 30 天）。 */
export function decayDaysBetween(fromDate, now = Date.now()) {
  if (!fromDate) return 1;
  const from = Date.parse(`${String(fromDate)}T00:00:00`);
  if (!Number.isFinite(from)) return 1;
  const days = Math.floor((now - from) / DAY_MS);
  return Math.max(1, Math.min(30, days));
}

export function needsDailyDecay(card, config = {}, now = Date.now()) {
  const cfg = normalizeMemoryCardConfig(config);
  if (card.lastDecayDate === todayKey(now)) return false;
  const hour = new Date(now).getHours();
  return hour >= cfg.dailyHour;
}
