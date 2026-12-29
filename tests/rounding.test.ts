import test from 'node:test';
import assert from 'node:assert/strict';
import { planBudget, PlanError } from '../src/planner.ts';

const EVEN = [
  { name: 'a', weight: 1, min: 0 },
  { name: 'b', weight: 1, min: 0 },
  { name: 'c', weight: 1, min: 0 },
];

test('remainder goes to the last section', () => {
  const plan = planBudget(EVEN, 1000);
  assert.deepEqual(plan.allocations.map((item) => item.tokens), [333, 333, 334]);
});

test('totals always match the usable window', () => {
  for (const window of [997, 1024, 8191, 65536]) {
    const plan = planBudget(EVEN, window, 13);
    const total = plan.allocations.reduce((sum, item) => sum + item.tokens, 0);
    assert.equal(total, plan.usable);
  }
});

test('minimums are honoured before the weighted split', () => {
  const plan = planBudget(
    [
      { name: 'system', weight: 1, min: 200 },
      { name: 'logs', weight: 3, min: 0 },
    ],
    1024,
  );
  assert.equal(plan.allocations[0].tokens >= 200, true);
  assert.equal(plan.allocations[0].tokens + plan.allocations[1].tokens, 1024);
});

test('oversized minimums are rejected', () => {
  assert.throws(
    () => planBudget([{ name: 'a', weight: 1, min: 900 }, { name: 'b', weight: 1, min: 900 }], 1024),
    PlanError,
  );
});
