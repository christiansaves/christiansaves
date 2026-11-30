# Trade Facts MCP

Deterministic, sourced commerce facts for AI agents. LLMs guess tax rates and miscount business days;
this server doesn't.

| Tool | What it answers |
|---|---|
| `get_vat_rate` | Standard VAT/GST rate for 40+ countries, all Canadian provinces (GST/HST/PST/QST), with rate history |
| `calculate_tax` | Net / each tax component / gross, cent-rounded, tax-inclusive or exclusive |
| `count_business_days` | Business days between dates, skipping weekends (country-specific) and official holidays |
| `add_business_days` | Deadline N business days from a date (payment terms, delivery SLAs) |
| `list_public_holidays` | Official holidays for 100+ countries and their subdivisions |
| `validate_iban` | Country, length and mod-97 checksum |
| `check_eu_vat_number` | Format check, then live confirmation in the EU VIES registry |
| `convert_currency` | ECB daily reference rates |

Every response includes its source and date. Errors are returned as `{"error": ...}` and are never billed.
Not tax or legal advice. US sales tax is out of scope.

## Run
```bash
pip install .
trade-facts-mcp                      # stdio
MCP_TRANSPORT=http PORT=8000 trade-facts-mcp   # streamable HTTP at /mcp
```

## Billing
- `BILLING_BACKEND=apify`: per-call pay-per-event on Apify (prices in `.actor/pay_per_event.json`).
- x402 / Stripe Machine Payments: put a payment-required middleware in front of `/mcp` on the host.

## Tests
```bash
pip install ".[test]" && pytest -q
```
