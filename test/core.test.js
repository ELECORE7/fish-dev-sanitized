import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PURPOSE_CONFIG, evaluatePurposeTick, ensurePurposeSchedule, inQuietHours, isDuplicateText, localDateKey, planNextFire } from '../src/purpose-engine.js';
import { targetClarity, applyDailyDecay } from '../src/memory-card.js';

const at = (h, m = 0) => new Date(2030, 0, 2, h, m).getTime();
const state = now => ({ day: localDateKey(now), countToday: 0 });
test('quiet hours span midnight and end at 08:30', () => {
  assert.equal(inQuietHours(at(23, 30)), true);
  assert.equal(inQuietHours(at(8, 29)), true);
  assert.equal(inQuietHours(at(8, 30)), false);
  assert.deepEqual(evaluatePurposeTick({now:at(2),state:state(at(2))}), {action:'wait',reason:'quiet',nextFireAt:at(8,30)});
});
test('an eligible tick runs; owner activity, budget, and daily cap defer it', () => {
  const now=at(10); const make=(env,s={})=>evaluatePurposeTick({now,env,state:{...state(now),...s}});
  assert.equal(make({}).action,'run');
  assert.equal(make({ownerIdleMs:0}).reason,'owner-active');
  assert.equal(make({budgetBlocked:true}).reason,'budget');
  assert.equal(make({}, {countToday:DEFAULT_PURPOSE_CONFIG.dailyMax}).reason,'daily-max');
  assert.equal(make({ownerAllowed:false}).reason,'owner-not-allowed');
});
test('first launch and catch-up use a single future wake', () => {
  const now=at(2);
  assert.equal(ensurePurposeSchedule(state(now), {now,random:()=>0}).nextFireAt,at(8,30));
  const late=at(14);
  assert.equal(planNextFire({now:late,lastRunAt:at(9),random:()=>0}),at(14,2));
});
test('duplicate checking recognizes Chinese bigrams and English words', () => {
  assert.equal(isDuplicateText('原型评测完成',[{text:'原型评测完成'}]),true);
  assert.equal(isDuplicateText('Sample build is ready.',[{planned:'sample build is ready'}]),true);
  assert.equal(isDuplicateText('compile dependency',[{text:'water the garden'}]),false);
});
test('low-priority memories decay a grade per run; pinned memories remain vivid', () => {
  const now=at(10); const memory={tags:[],importance:30,createdAt:now-80*86_400_000,lastSeenAt:now-80*86_400_000,clarity:'clear'};
  assert.equal(targetClarity(memory,{},now),'forgotten');
  assert.equal(targetClarity({...memory,pinned:true},{},now),'vivid');
  const card={stats:{},lastDecayDate:'',records:[{...memory}]};
  assert.equal(applyDailyDecay(card,{},now),true);
  assert.equal(card.records[0].clarity,'fuzzy');
  assert.equal(applyDailyDecay(card,{},now),false);
  assert.equal(card.records[0].clarity,'fuzzy');
});
