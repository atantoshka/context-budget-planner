# context-budget-planner

A context window is a fixed budget, but prompt sections are usually sized by
feel. This tool reads a small INI file describing each section, its relative
weight and an optional minimum, then splits a token window between them. It
came out of nginx log summarisation prompts that kept overrunning the window.

## What it does

- Parses `[section]` blocks; `#` and `;` start comments.
- `weight` (default 1) sets the relative share of the leftover window.
- `min` (default 0) reserves tokens before the weighted split happens.
- `--reserve` keeps headroom for the model reply or a system wrapper.
- `--json` prints the same plan as machine-readable JSON.
- The last section absorbs rounding remainders, so the total always matches
  the usable window exactly.

## Usage

```ini
# plan.ini
[system]
weight = 1
min = 200

[logs]
weight = 3

[question]
weight = 1
min = 100
```

```console
$ node --experimental-strip-types src/cli.ts plan.ini --window 8192 --reserve 512
section   weight  min  tokens
system    1       200  1676
logs      3       0    4428
question  1       100  1576
usable 7680 of 8192 tokens (reserve 512)
```

## Edge cases

- Duplicate sections, duplicate keys and entries outside a section are
  rejected with the offending line number.
- Unknown keys inside a section are rejected rather than ignored.
- Minimums above the usable window exit with code 1 and report the shortfall.
- Exit codes: 0 planned, 1 bad input, 2 bad flags.

## Caveats and tests

Token counts are estimated from character length (about four characters per
token), so treat them as a planning aid rather than an exact model count.
Rounding favours earlier sections; the final section takes the remainder.
`npm test` runs the node:test suite against the parser and the allocator.
