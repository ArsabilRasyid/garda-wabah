# Environment Card — Garda Wabah

- **Package**: `garda-wabah`
- **Capability**: `outbreak-diagnosis-containment`
- **Shared Rules**: `game/ga-kernel.js` + `game/rules.js`
- **Informed Policy**: `agents/informed.mjs`

## Commands

```sh
node harness/cli/ga.mjs env garda-wabah
node harness/cli/ga.mjs verify garda-wabah --only env --details
node harness/cli/ga.mjs runcard garda-wabah
```

## Seeds & Splits

- `train`: `100000..199999`
- `heldout`: `400000..499999`
- `showcase`: `600000..699999`
- Difficulties: `1` (18 hari), `2` (28 hari), `3` (38 hari).
