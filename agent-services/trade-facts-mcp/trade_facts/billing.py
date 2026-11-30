"""Pluggable per-call billing. The server calls charge(tool) after each successful tool call.

BILLING_BACKEND=none   (default) no charging, for local use and free tier
BILLING_BACKEND=apify  charges an Apify pay-per-event event named after the tool (Apify bills the caller)
x402 / Stripe MPP are applied at the HTTP layer of the hosting platform, not here (see README).
"""
from __future__ import annotations

import logging
import os

log = logging.getLogger("trade_facts.billing")
_counts: dict[str, int] = {}


async def charge(tool: str) -> None:
    _counts[tool] = _counts.get(tool, 0) + 1
    backend = os.getenv("BILLING_BACKEND", "none").lower()
    if backend == "apify":
        from apify import Actor  # optional dependency
        await Actor.charge(event_name=tool.replace("_", "-"), count=1)
    elif backend != "none":
        log.warning("Unknown BILLING_BACKEND=%s; not charging", backend)


def usage() -> dict[str, int]:
    return dict(_counts)
