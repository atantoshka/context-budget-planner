import { parseIni, type IniSection } from './ini.ts';

export interface SectionSpec {
  name: string;
  weight: number;
  min: number;
}

export interface Allocation {
  section: string;
  weight: number;
  min: number;
  tokens: number;
}

export interface Plan {
  window: number;
  reserve: number;
  usable: number;
  allocations: Allocation[];
}

export class PlanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PlanError';
  }
}

const KNOWN_KEYS = new Set(['weight', 'min']);

export function toSpecs(sections: IniSection[]): SectionSpec[] {
  return sections.map((section) => {
    for (const key of Object.keys(section.values)) {
      if (!KNOWN_KEYS.has(key)) {
        throw new PlanError(`section ${section.name}: unknown key ${key}`);
      }
    }
    const weight = readNumber(section, 'weight', 1);
    const min = readNumber(section, 'min', 0);
    if (weight <= 0) throw new PlanError(`section ${section.name}: weight must be positive`);
    if (!Number.isInteger(min) || min < 0) {
      throw new PlanError(`section ${section.name}: min must be a non-negative integer`);
    }
    return { name: section.name, weight, min };
  });
}

function readNumber(section: IniSection, key: string, fallback: number): number {
  const raw = section.values[key];
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    throw new PlanError(`section ${section.name}: ${key} is not a number`);
  }
  return value;
}

export function planBudget(specs: SectionSpec[], window: number, reserve = 0): Plan {
  if (!Number.isInteger(window) || window <= 0) {
    throw new PlanError('window must be a positive integer');
  }
  if (!Number.isInteger(reserve) || reserve < 0) {
    throw new PlanError('reserve must be a non-negative integer');
  }
  if (reserve >= window) throw new PlanError('reserve must be smaller than the window');
  if (specs.length === 0) throw new PlanError('at least one section is required');

  const usable = window - reserve;
  const minTotal = specs.reduce((sum, spec) => sum + spec.min, 0);
  if (minTotal > usable) {
    throw new PlanError(`minimums need ${minTotal} tokens but only ${usable} are usable`);
  }

  const totalWeight = specs.reduce((sum, spec) => sum + spec.weight, 0);
  const remaining = usable - minTotal;
  let assigned = 0;
  const allocations = specs.map((spec, index) => {
    const share = index === specs.length - 1
      ? remaining - assigned
      : Math.floor((remaining * spec.weight) / totalWeight);
    assigned += share;
    return { section: spec.name, weight: spec.weight, min: spec.min, tokens: spec.min + share };
  });

  return { window, reserve, usable, allocations };
}

export function planFromText(text: string, window: number, reserve = 0): Plan {
  return planBudget(toSpecs(parseIni(text)), window, reserve);
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function formatPlan(plan: Plan): string {
  const rows: string[][] = [['section', 'weight', 'min', 'tokens']];
  for (const item of plan.allocations) {
    rows.push([item.section, String(item.weight), String(item.min), String(item.tokens)]);
  }
  const widths = rows[0].map((_, column) => Math.max(...rows.map((row) => row[column].length)));
  return rows
    .map((row) => row.map((cell, column) => cell.padEnd(widths[column])).join('  ').trimEnd())
    .join('\n');
}
