import { DEFAULT_PURPOSE_CONFIG, localDateKey, evaluatePurposeTick, isDuplicateText } from '../src/purpose-engine.js';
import { targetClarity, applyDailyDecay } from '../src/memory-card.js';
const morning = new Date(2030, 0, 2, 10).getTime();
const night = new Date(2030, 0, 2, 2).getTime();
const finding = 'The sample build requires a new dependency.';
const decide = (now, history = [], env = {}) => {
  const tick = evaluatePurposeTick({ now, config: DEFAULT_PURPOSE_CONFIG, state: { day: localDateKey(now), countToday: 0 }, env });
  return tick.action === 'run' && isDuplicateText(finding, history)
    ? { action: 'silent', reason: 'duplicate' } : tick;
};
const memory = { tags: [], importance: 30, clarity: 'clear', createdAt: morning - 80*86_400_000, lastSeenAt: morning - 80*86_400_000 };
const card = { records: [{...memory}], stats: {}, lastDecayDate: '' };
applyDailyDecay(card, {}, morning);
console.log(JSON.stringify({
  newFinding: decide(morning),
  quietHours: decide(night),
  repeatedFinding: decide(morning, [{ text: finding }]),
  budgetExhausted: decide(morning, [], { budgetBlocked: true }),
  memory: { before: memory.clarity, target: targetClarity(memory, {}, morning), afterOnePass: card.records[0].clarity },
}, null, 2));
