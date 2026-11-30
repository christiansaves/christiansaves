"""MCP server exposing Trade Facts tools to AI agents."""
from __future__ import annotations

import functools
import os

from mcp.server.mcpserver import MCPServer

from . import core
from .billing import charge

mcp = MCPServer(
    "trade-facts",
    version="0.1.0",
    instructions=(
        "Deterministic commerce facts for agents: VAT/GST rates and tax splits, business-day math with "
        "official holiday calendars (100+ countries), IBAN validation, EU VAT number checks (VIES) and "
        "ECB reference FX rates. Every answer carries its source and date. Not tax or legal advice."
    ),
)


def _tool(fn):
    @functools.wraps(fn)
    async def wrapper(*a, **kw):
        try:
            result = fn(*a, **kw)
        except core.FactError as e:
            return {"error": str(e)}  # not billed
        await charge(fn.__name__)
        return result
    return mcp.tool()(wrapper)


@_tool
def get_vat_rate(country: str, region: str | None = None) -> dict:
    """Standard VAT/GST rate for an ISO country code. Canada needs a province code (e.g. QC, ON)."""
    return core.vat_rate(country, region)


@_tool
def calculate_tax(amount: float, country: str, region: str | None = None, amount_includes_tax: bool = False) -> dict:
    """Split an amount into net, each tax component (e.g. GST + QST) and gross, rounded to cents."""
    return core.compute_tax(amount, country, region, amount_includes_tax)


@_tool
def count_business_days(start: str, end: str, country: str, subdivision: str | None = None) -> dict:
    """Business days between two ISO dates (excludes start, includes end), skipping weekends and public holidays."""
    return core.business_days_between(start, end, country, subdivision)


@_tool
def add_business_days(start: str, days: int, country: str, subdivision: str | None = None) -> dict:
    """Date N business days after start (negative N goes back). Use for deadlines, delivery and payment terms."""
    return core.add_business_days(start, days, country, subdivision)


@_tool
def list_public_holidays(country: str, year: int, subdivision: str | None = None) -> dict:
    """Official public holidays for a country (and optional subdivision) in a given year."""
    return core.holidays_in_year(country, year, subdivision)


@_tool
def validate_iban(iban: str) -> dict:
    """Check an IBAN's country, length and checksum. Structural check only."""
    return core.validate_iban(iban)


@_tool
def check_eu_vat_number(vat_number: str) -> dict:
    """Validate an EU VAT number's format, then confirm it in the EU VIES registry (returns company name if public)."""
    return core.validate_eu_vat(vat_number)


@_tool
def convert_currency(amount: float, from_currency: str, to_currency: str) -> dict:
    """Convert using the European Central Bank daily reference rates (~30 currencies)."""
    return core.convert_currency(amount, from_currency, to_currency)


def main() -> None:
    transport = os.getenv("MCP_TRANSPORT", "stdio")
    if transport == "http":
        mcp.run(transport="streamable-http", host=os.getenv("HOST", "0.0.0.0"), port=int(os.getenv("ACTOR_WEB_SERVER_PORT") or os.getenv("PORT", "8000")))
    else:
        mcp.run()


if __name__ == "__main__":
    main()
