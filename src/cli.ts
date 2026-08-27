import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { IniError } from './ini.ts';
import { formatPlan, planFromText, PlanError } from './planner.ts';

const USAGE = [
  'usage: budget <plan.ini> [options]',
  '',
  'options:',
  '  -w, --window <tokens>   total context window (required)',
  '  -r, --reserve <tokens>  headroom kept out of the split (default 0)',
  '      --json              print the plan as JSON',
  '  -h, --help              show this message',
].join('\n');

function fail(message: string, code: number): never {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

function toInteger(raw: string, label: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value)) fail(`${label} must be an integer, got ${raw}`, 2);
  return value;
}

function main(): void {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        window: { type: 'string', short: 'w' },
        reserve: { type: 'string', short: 'r', default: '0' },
        json: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
    });
  } catch (error) {
    fail(`${(error as Error).message}\n\n${USAGE}`, 2);
  }

  const { values, positionals } = parsed;
  if (values.help) {
    process.stdout.write(`${USAGE}\n`);
    return;
  }
  if (positionals.length !== 1) fail(`expected one plan file\n\n${USAGE}`, 2);
  if (values.window === undefined) fail(`--window is required\n\n${USAGE}`, 2);

  const window = toInteger(values.window, 'window');
  const reserve = toInteger(values.reserve ?? '0', 'reserve');

  let text: string;
  try {
    text = readFileSync(positionals[0], 'utf8');
  } catch {
    fail(`cannot read ${positionals[0]}`, 1);
  }

  try {
    const plan = planFromText(text, window, reserve);
    if (values.json) {
      process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
      return;
    }
    process.stdout.write(`${formatPlan(plan)}\n`);
    process.stdout.write(`usable ${plan.usable} of ${plan.window} tokens (reserve ${plan.reserve})\n`);
  } catch (error) {
    if (error instanceof IniError || error instanceof PlanError) fail(error.message, 1);
    throw error;
  }
}

main();
