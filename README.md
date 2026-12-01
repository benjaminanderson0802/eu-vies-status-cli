# eu-vies-status-cli

Zero-dependency Node.js (18+ ESM) CLI and JavaScript/TypeScript library to monitor live **European Commission VIES** availability across all **28 EU + XI Member State nodes** and validate EU VAT numbers.

Built for CI/CD health checks, cron outage alerts, and resilient B2B checkout flows that need to distinguish between an invalid VAT number and a temporary VIES Member State outage (`MS_UNAVAILABLE` / `MS_MAX_CONCURRENT_REQ`).

> Prefer a browser view with per-country outage history? Check the live 28-node monitor at **[plugins.andersonfactory.com/vies-status](https://plugins.andersonfactory.com/vies-status/)**.

---

## Features

- **Zero runtime dependencies** — uses native Node 18+ `fetch` and `AbortSignal.timeout()`
- **Strict 5-second default timeout** — prevents hanging checkouts or stalled cron jobs
- **All 28 EU + `XI` VAT formats offline** — validates syntax locally before touching VIES, including automatic `GR` → `EL` normalization for Greece
- **Outage-aware validation** — explicitly separates transient VIES outages (`viesUnavailable: true`) from unregistered VAT numbers (`valid: false, viesUnavailable: false`)
- **CI-friendly exit codes** — exits `0` when healthy and `2` when a Member State node is unavailable
- **First-class TypeScript types** — bundled `types/index.d.ts`

---

## Installation

Run directly without installing:

```bash
npx eu-vies-status-cli
```

Install globally for the `vies-status` CLI:

```bash
npm install -g eu-vies-status-cli
```

Or add as a project dependency for programmatic use:

```bash
npm install eu-vies-status-cli
```

---

## CLI Usage

```bash
# Show live status table for all 28 EU/XI VIES nodes
vies-status

# Check a single country node (exits 0 if Available, 2 if Unavailable)
vies-status --country DE

# Greece accepts both EL and ISO code GR
vies-status --country GR

# Validate VAT format locally + query live EC VIES REST API
vies-status --validate DE123456789

# Machine-readable JSON output (works with all modes)
vies-status --json
vies-status --country FR --json
vies-status --validate NL123456789B01 --json

# Custom timeout in milliseconds (default: 5000)
vies-status --timeout 3000
```

### CLI Flags

| Flag | Alias | Description |
| --- | --- | --- |
| `--country <CODE>` | `-c` | Check a single EU/XI country node (`DE`, `FR`, `NL`, `EL`/`GR`, `XI`, etc.) |
| `--validate <VAT>` | — | Validate VAT format locally and run a live EC VIES lookup |
| `--json` | `-j` | Output machine-readable JSON |
| `--timeout <MS>` | `-t` | Request timeout in milliseconds (default: `5000`) |
| `--version` | `-v` | Print package version |
| `--help` | `-h` | Show usage help |

---

## CI / Cron Exit Codes

`vies-status` uses distinct exit codes so monitoring scripts and CI jobs can alert specifically on VIES outages:

| Exit Code | Meaning |
| --- | --- |
| `0` | Healthy / Country node `Available` / VAT number is `valid` |
| `1` | Usage error, network failure, invalid VAT format, or unregistered VAT number |
| `2` | Target VIES node is `Unavailable` or returned a transient VIES outage (`MS_UNAVAILABLE`, `MS_MAX_CONCURRENT_REQ`, timeout) |

### Example: Cron Alert for Germany (`DE`) VIES Node

```bash
vies-status --country DE --json || [ $? -eq 2 ] && echo "DE VIES node is down"
```

---

## Programmatic API (JavaScript & TypeScript)

```ts
import {
  fetchViesStatus,
  checkVatNumber,
  validateVatFormat,
} from 'eu-vies-status-cli';

// 1. Offline format check (0 network calls; normalizes GR -> EL)
const format = validateVatFormat('GR', '094014201');
console.log(format);
// { valid: true, countryCode: 'EL', vatNumber: '094014201', countryName: 'Greece', ... }

// 2. Fetch live status for all 28 EU/XI VIES nodes (5s timeout by default)
const status = await fetchViesStatus({ timeoutMs: 5000 });
console.log(`${status.availableCount}/${status.totalCountries} nodes available`);
if (!status.ok) {
  console.warn('Unavailable nodes:', status.unavailableCountries);
}

// 3. Validate a VAT number with graceful outage handling (never-block checkout pattern)
const result = await checkVatNumber('DE', '123456789', { timeoutMs: 5000 });

if (result.valid) {
  console.log('Verified VAT:', result.name, result.requestIdentifier);
} else if (result.viesUnavailable) {
  // VIES is rate-limiting or down (e.g. MS_MAX_CONCURRENT_REQ / MS_UNAVAILABLE).
  // Do not falsely reject a legitimate B2B customer — defer verification or queue a retry.
  console.warn('VIES temporarily unavailable:', result.error);
} else {
  console.log('Invalid or unregistered VAT:', result.error);
}
```

### API Reference

- **`fetchViesStatus({ timeoutMs = 5000 })`**  
  Queries `https://ec.europa.eu/taxation_customs/vies/rest-api/check-status` with `AbortSignal.timeout(timeoutMs)` and returns:
  `{ ok, vowAvailable, totalCountries, availableCount, unavailableCountries, countries, checkedAt }`.
- **`checkVatNumber(countryCode, vatNumber, { timeoutMs = 5000 })`**  
  Validates format offline first, then calls `https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number` and returns:
  `{ valid, countryCode, vatNumber, name, address, requestIdentifier, viesUnavailable, error }`.
- **`validateVatFormat(countryCode, vatNumber)`**  
  Pure offline regex check for all 28 EU + `XI` prefixes (normalizes `GR` → `EL` and strips spaces, hyphens, and dots).

---

## Supported 28 EU + XI VAT Formats

| Code | Country | Format Rule | Example |
| --- | --- | --- | --- |
| `AT` | Austria | `U` + 8 digits | `ATU12345678` |
| `BE` | Belgium | 10 digits (starts with `0` or `1`) | `BE0123456789` |
| `BG` | Bulgaria | 9 or 10 digits | `BG123456789` |
| `CY` | Cyprus | 8 digits + 1 letter | `CY12345678L` |
| `CZ` | Czechia | 8, 9, or 10 digits | `CZ12345678` |
| `DE` | Germany | 9 digits | `DE123456789` |
| `DK` | Denmark | 8 digits | `DK12345678` |
| `EE` | Estonia | 9 digits | `EE123456789` |
| `EL` | Greece (`GR` → `EL`) | 9 digits | `EL123456789` |
| `ES` | Spain | 9 chars (letter + 7 digits + char, or 8 digits + letter) | `ESA12345674` |
| `FI` | Finland | 8 digits | `FI12345678` |
| `FR` | France | 2 alphanumeric chars (excl. `I`/`O`) + 9 digits | `FR12345678901` |
| `HR` | Croatia | 11 digits | `HR12345678901` |
| `HU` | Hungary | 8 digits | `HU12345678` |
| `IE` | Ireland | 7 digits + 1–2 letters (or legacy 8-char format) | `IE1234567T` |
| `IT` | Italy | 11 digits | `IT12345678901` |
| `LT` | Lithuania | 9 or 12 digits | `LT123456789` |
| `LU` | Luxembourg | 8 digits | `LU12345678` |
| `LV` | Latvia | 11 digits | `LV12345678901` |
| `MT` | Malta | 8 digits | `MT12345678` |
| `NL` | Netherlands | 9 digits + `B` + 2 digits | `NL123456789B01` |
| `PL` | Poland | 10 digits | `PL1234567890` |
| `PT` | Portugal | 9 digits | `PT123456789` |
| `RO` | Romania | 2 to 10 digits | `RO1234567890` |
| `SE` | Sweden | 12 digits | `SE123456789001` |
| `SI` | Slovenia | 8 digits | `SI12345678` |
| `SK` | Slovakia | 10 digits | `SK1234567890` |
| `XI` | Northern Ireland | 9 or 12 digits, `GD` + 3 digits, or `HA` + 3 digits | `XI123456789` |

---

## Related Monitoring & WooCommerce Tools

- **Live 28-Node VIES Status Dashboard:** [plugins.andersonfactory.com/vies-status](https://plugins.andersonfactory.com/vies-status/)
- **Per-Country VIES Status Pages:** [Germany (DE)](https://plugins.andersonfactory.com/vies-status/germany/) · [France (FR)](https://plugins.andersonfactory.com/vies-status/france/) · [Netherlands (NL)](https://plugins.andersonfactory.com/vies-status/netherlands/)
- **Never-Block EU VAT for WooCommerce:** [SafeVAT Guard](https://plugins.andersonfactory.com/safevat-guard/) — keeps B2B WooCommerce checkouts converting during VIES outages with queued re-verification and audit trails

---

## Development

```bash
node --test
```

## License

MIT © 2026 [Anderson Factory / Anderson Education LLC](https://plugins.andersonfactory.com)
