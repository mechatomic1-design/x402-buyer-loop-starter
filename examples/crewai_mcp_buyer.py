"""CrewAI buyer example for the x402 buyer-loop starter.

Released CrewAI: wrap the Coinbase Payments MCP bundle with MCPServerAdapter.

    pip install "crewai-tools[mcp]"
    npx @coinbase/payments-mcp install --client other

The installer writes the stdio bundle to ~/.payments-mcp/bundle.js.
First use opens a Coinbase sign-in window. No key or secret belongs in this file.

The prompt below is NOT the spend cap. Enforce the $0.05 per-call limit and the
one-paid-call-per-run limit in code that inspects the 402 before signing, or in
your wallet policy. See examples/capped-buyer-loop.mjs for that pattern.

This script is not run by "npm test". Running it can make a paid call.
"""

import json
import urllib.request
from pathlib import Path

INDEX_URL = "https://x402search.com/api/v1/index"  # free
TARGET_PATH = "/api/v1/global-permits"
API_HOST = "pw-agent-data-api.mechatomic1.workers.dev"


def discover_free(target_path: str = TARGET_PATH) -> dict | None:
    """Free discovery from the x402search.com index.

    Do not use https://x402search.com/api/v1/search here: it costs $0.01 USDC.
    """
    request = urllib.request.Request(INDEX_URL, headers={"Accept": "application/json"})
    with urllib.request.urlopen(request, timeout=30) as response:
        index = json.load(response)
    for entry in index.get("endpoints", []):
        url = entry.get("url", "")
        if API_HOST in url and target_path in url:
            return entry
    return None


def run_released_crewai() -> None:
    """Working pattern on released crewai-tools: MCPServerAdapter."""
    from crewai import Agent, Crew, Task
    from crewai_tools import MCPServerAdapter
    from mcp import StdioServerParameters

    entry = discover_free()
    if entry is None:
        raise SystemExit("Target route not found in the free index")
    print("Discovered for free:", entry["name"], "->", entry["url"], "(index price", entry.get("price_usdc"), ")")

    server = StdioServerParameters(
        command="node",
        args=[str(Path.home() / ".payments-mcp" / "bundle.js")],
    )

    with MCPServerAdapter(server, connect_timeout=60) as coinbase_tools:
        agent = Agent(
            role="Capped x402 buyer",
            goal="Make at most one paid call, and only if the 402 price is at most 0.05 USDC.",
            backstory=(
                "You already selected a route from the free x402search.com index. "
                "You do not call https://x402search.com/api/v1/search, which costs 0.01 USDC. "
                "You stop if the price is above the cap, and you do not retry a payment."
            ),
            tools=coinbase_tools,
        )
        task = Task(
            description=(
                "Call GET " + entry["url"] + " once. "
                "Pay only if the 402 amount is at most 0.05 USDC. Return the JSON."
            ),
            expected_output="The paid JSON response, or a note that the call was refused by the spend cap.",
            agent=agent,
        )
        Crew(agents=[agent], tasks=[task]).kickoff()


# ---------------------------------------------------------------------------
# UNRELEASED: CoinbaseAgenticWalletTool
#
# crewAIInc/crewAI pull request #5785 ("feat(tools): add CoinbaseAgenticWalletTool
# with x402 payment support") was closed on 2026-09-17 without being merged.
# The class is not exported by released crewai-tools, so the snippet below fails
# on current releases. It is kept only as a reference for if it ships later.
#
# from crewai import Agent, Crew, Task
# from crewai_tools import CoinbaseAgenticWalletTool
#
# with CoinbaseAgenticWalletTool() as coinbase_tools:
#     agent = Agent(
#         role="Capped x402 buyer",
#         goal="Make at most one paid call, and only if the 402 price is at most 0.05 USDC.",
#         backstory="Use the free x402search.com index for discovery. Do not pay for search.",
#         tools=coinbase_tools,
#     )
#     task = Task(
#         description=(
#             "Call GET https://pw-agent-data-api.mechatomic1.workers.dev/api/v1/carrier-trust?dot=2979171 "
#             "once, under a 0.05 USDC cap."
#         ),
#         expected_output="The paid JSON response, or a note that the call was refused by the spend cap.",
#         agent=agent,
#     )
#     Crew(agents=[agent], tasks=[task]).kickoff()
# ---------------------------------------------------------------------------


if __name__ == "__main__":
    run_released_crewai()
