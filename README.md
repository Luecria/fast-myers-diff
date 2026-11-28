# fast-myers-diff

[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/Luecria/fast-myers-diff/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/Luecria/fast-myers-diff/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)

A fast Myers line-diff drop-in for makefun-diff 1.0.0, built to produce the exact same answers in a CPU-time-scored competition. Interned lines make comparisons integer-only, while typed arrays store the Myers frontier and its backtracking snapshots.

## Run it

```sh
MAKEFUN_INPUT_DIR=in MAKEFUN_OUTPUT_DIR=out node main.ts
```

Reads `in/cases.json` and writes `out/expected.json`, plus an identical `out/answers.json` fallback. If `cases.json` is absent, the entrypoint uses the first `.json` file in the input directory.

## How it works

Lines split on `'\n'` only and retain their newline characters; a carriage return remains part of its line. Common prefix and suffix lines are trimmed before the middle is searched. Myers greedy search uses a deletion-preferred tie-break and records typed-array snapshots to recover the shortest edit script.

The `makefun-diff/1` patch format groups changes into hunks with up to three context lines on each side. Runs separated by at most six kept lines merge into one hunk. Each change run lists deletions before insertions, and a `%` line marks content without a trailing newline.

[make.fun](https://make.fun/?ref=t2m0zqpw&utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
