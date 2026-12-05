# Big Fish (大肥鱼) · fish-dev, sanitized edition

Big Fish is a macOS / Feishu adaptation of SurfCore. This repository contains
selected **working core source**, not screenshots or a mock website. It runs
deterministic examples without Feishu, DSH, accounts, model keys, or network access.

```sh
npm test
npm run demo
```

Requires Node.js 20+. No dependency installation is needed.

## What you can inspect

| Module | Behavior |
| --- | --- |
| `src/purpose-engine.js` | Purpose tick gating, quiet hours, rescheduling, daily limits, and duplicate filtering. |
| `src/memory-card.js` | Importance, recency and recall determine target clarity; a maintenance pass moves one grade at a time. |
| `demo/replay.js` | Synthetic, in-memory cases running the real extracted functions. |
| `test/core.test.js` | Tests for quiet hours, budget limits, repeat alerts and memory aging. |

The full project uses a messaging transport, local agent runtime, and memory
store. This code release deliberately omits their runtime integrations, account
and tenant configuration, real chat and memory data, upstream private URLs,
and Git history. It does not start a service or send a message.

## Planned Grok integration

I want to evaluate Grok as an optional reasoning backend for summarizing
findings and deciding which ones deserve follow-up. The local quiet-hours,
deduplication and budget checks will remain in control of delivery. The first
trial will replay synthetic scenarios and compare useful alerts, missed
follow-ups, latency and token usage. Grok is **not integrated** in this edition.

Derived from SurfCore. See [LICENSE](LICENSE) for the original copyright notice
and [PROVENANCE.md](PROVENANCE.md) for the source and adaptation boundaries.
