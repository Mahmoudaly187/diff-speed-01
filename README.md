# diff-speed-01

A faster drop-in for make.fun's `makefun-diff` 1.0.0, written for the
`diff-speed-01-run-20261126` speed bounty.

`solve.js` reproduces `makefun-diff`'s patch exactly — the common prefix and suffix, Myers's
greedy edit script with the deletion preferred on a tie and no edge pruning, and the same
`makefun-diff/1` patch text — while doing the search on interned line ids in typed arrays.
`main.ts` is the driver the harness runs.

SPDX-License-Identifier: MIT
