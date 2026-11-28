# diff-speed-01

[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/Mahmoudaly187/diff-speed-01/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/Mahmoudaly187/diff-speed-01/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)

A faster drop-in for make.fun's `makefun-diff` 1.0.0, entered in the
[Diff two texts faster](https://make.fun/bounty/diff-speed-01-run-20261126) bounty.

`solve.js` reproduces `makefun-diff`'s patch exactly — the common prefix and then the common
suffix, Myers's greedy edit script with the deletion preferred when a deletion and an insertion
reach the same old line and no edge diagonal pruned, and the same `makefun-diff/1` patch text
with 3 lines of context and hunks merged at 6 — while doing the search on interned line ids in
typed arrays instead of one linked path object per step.

`main.ts` is the driver the harness runs: it reads `/input/cases.json`, answers each case with
`run()` from `solve.js`, and writes `/output/answers.json`.

Locally, over the practice set, it returns the reference answer for every case and uses about a
third of `makefun-diff` 1.0.0's CPU time.

Run it: `node main.ts` with `MAKEFUN_INPUT_DIR` and `MAKEFUN_OUTPUT_DIR` set outside a container.

SPDX-License-Identifier: MIT
