/* The Coach plans around the body-weight goal: the goal weight and the weekly-rate range reach
 * every job as `weightGoal`, so a plan built during a cut is one a calorie deficit can carry. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { tempData, sampleState } from './helpers.mjs';

tempData();
const payload = await import('../coach/core/payload.js');
const { weightGoalOf } = await import('../coach/core/context.js');
const { handleFor } = await import('../coach/handle.js');

const weighIns = [{ d: '2026-11-20', w: 120.4 }, { d: '2026-12-02', w: 118.9 }, { d: '2026-11-27', w: 119.6 }];

test('a cut: goal, latest weigh-in, distance and the weekly range', () => {
  const S = { targetW: 92, bodyweight: weighIns, rateGoal: { dir: 'lose', by: 'w', lo: 0.9, hi: 0.5 } };
  assert.deepEqual(weightGoalOf(S), {
    dir: 'lose', goal: 92, latest: 118.9, on: '2026-12-02', toGo: 26.9, rate: { by: 'w', lo: 0.5, hi: 0.9 }
  });
});

test('no range: the direction is read from goal against the latest weigh-in', () => {
  assert.equal(weightGoalOf({ targetW: 92, bodyweight: weighIns }).dir, 'lose');
  assert.equal(weightGoalOf({ targetW: 130, bodyweight: weighIns }).dir, 'gain');
  assert.equal(weightGoalOf({ targetW: 118, bodyweight: weighIns }).dir, 'hold');
  assert.deepEqual(weightGoalOf({ targetW: 92 }), { goal: 92 });
});

test('a range without a goal weight still tells the direction', () => {
  assert.deepEqual(weightGoalOf({ rateGoal: { dir: 'lose', by: '%', lo: 0.5, hi: 1 } }), { dir: 'lose', rate: { by: '%', lo: 0.5, hi: 1 } });
});

test('nothing set, or junk, is no block', () => {
  assert.equal(weightGoalOf({}), null);
  assert.equal(weightGoalOf({ targetW: null, rateGoal: null }), null);
  assert.equal(weightGoalOf({ targetW: 'x', rateGoal: { dir: 'sideways', lo: 1, hi: 2 } }), null);
  assert.equal(weightGoalOf({ rateGoal: { dir: 'lose', lo: 0, hi: 0 } }), null);
  assert.equal(weightGoalOf({ targetW: 1e6 }), null);
});

test('every job reads it, a first plan included', () => {
  const S = { ...sampleState(), targetW: 92, bodyweight: weighIns, rateGoal: { dir: 'lose', by: 'w', lo: 0.5, hi: 0.9 } };
  for (const kind of ['create', 'review', 'ask', 'adapt', 'debrief']) {
    const p = payload.build(S, { handle: handleFor('u1'), kind, note: 'hi' });
    assert.equal(p.weightGoal?.dir, 'lose', kind);
    assert.equal(p.weightGoal.goal, 92, kind);
  }
  const plain = payload.build({ ...sampleState(), targetW: null, rateGoal: null }, { handle: handleFor('u1'), kind: 'create' });
  assert.equal('weightGoal' in plain, false);
});

test('the prompts tell the Coach how to train a cut', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../coach/prompts/common.md', import.meta.url), 'utf8');
  assert.match(src, /## Training on a cut/);
  assert.match(src, /`weightGoal`/);
  const create = (await import('node:fs')).readFileSync(new URL('../coach/prompts/create.md', import.meta.url), 'utf8');
  assert.match(create, /weightGoal\.dir/);
});

test('a hold range: sizes, read as plus or minus `hi` by the prompt', async () => {
  assert.deepEqual(weightGoalOf({ rateGoal: { dir: 'hold', by: 'w', lo: 0, hi: 0.25 } }), { dir: 'hold', rate: { by: 'w', lo: 0, hi: 0.25 } });
  const src = (await import('node:fs')).readFileSync(new URL('../coach/prompts/common.md', import.meta.url), 'utf8');
  assert.match(src, /holding anything from `-hi` to `hi`/);
  assert.match(src, /not proof of what they eat now/);
});

test('a weigh-in without a real date never stands for the latest', () => {
  const S = { targetW: 92, bodyweight: [...weighIns, { d: 'zzz', w: 60 }, { d: 'yesterday', w: 200 }] };
  const g = weightGoalOf(S);
  assert.equal(g.latest, 118.9);
  assert.equal(g.dir, 'lose');
});
