import test from 'node:test';
import assert from 'node:assert/strict';
import { IniError, parseIni } from '../src/ini.ts';
import { estimateTokens, formatPlan, planBudget, planFromText, PlanError, toSpecs } from '../src/planner.ts';

const SAMPLE = `# prompt sections
[system]
weight = 1
min = 200

[logs]
weight = 3

[question]
weight = 1
min = 100
`;

test('parses sections and values', () => {
  const sections = parseIni(SAMPLE);
  assert.deepEqual(sections.map((section) => section.name), ['system', 'logs', 'question']);
  assert.equal(sections[1].values.weight, '3');
});

test('rejects duplicate sections', () => {
  assert.throws(() => parseIni('[a]\n[a]\n'), IniError);
});

test('rejects keys outside a section', () => {
  assert.throws(() => parseIni('weight = 2\n'), IniError);
});

test('applies defaults for weight and min', () => {
  assert.deepEqual(toSpecs(parseIni('[logs]\n')), [{ name: 'logs', weight: 1, min: 0 }]);
});

test('rejects unknown keys', () => {
  assert.throws(() => toSpecs(parseIni('[logs]\npriority = 2\n')), PlanError);
});

test('allocates the sample plan', () => {
  const plan = planFromText(SAMPLE, 8192, 512);
  assert.equal(plan.usable, 7680);
  assert.deepEqual(plan.allocations.map((item) => item.tokens), [1676, 4428, 1576]);
});

test('minimums above the usable window throw', () => {
  assert.throws(() => planBudget([{ name: 'a', weight: 1, min: 4096 }], 1024), PlanError);
});

test('estimates tokens from character length', () => {
  assert.equal(estimateTokens(''), 0);
  assert.equal(estimateTokens('abcd'), 1);
  assert.equal(estimateTokens('abcde'), 2);
});

test('formats a plan as a table', () => {
  const table = formatPlan(planBudget([{ name: 'logs', weight: 1, min: 0 }], 400));
  assert.match(table, /^section\s+weight\s+min\s+tokens\nlogs\s+1\s+0\s+400$/);
});
