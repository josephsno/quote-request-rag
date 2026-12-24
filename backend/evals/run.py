"""Measure accuracy, speed and cost on evals/cases.json. Run: python -m evals.run

Three numbers matter most:
  top-1        the right product is ranked first
  top-3        the right product is in the three shown
  wrong, sure  the system said "matched" for a wrong product. Keep this at zero:
               it is worse than asking a person to check.
"""
import json
import statistics
from dataclasses import replace
from pathlib import Path

from app.core.config import settings
from app.quotes.pipeline import QuotePipeline


def evaluate(pipeline: QuotePipeline, cases: list[dict]) -> dict:
    total = top1 = top3 = not_available = flagged = wrong_but_sure = 0
    latencies, costs, problems = [], [], []
    for case in cases:
        response = pipeline.run(case["text"])
        latencies.append(response.latency_ms)
        costs.append(response.usage.estimated_cost_usd)
        expected = case["expected_skus"]
        first = {i.matches[0].sku for i in response.items if i.matches}
        shown = {m.sku for i in response.items for m in i.matches}
        total += len(expected)
        top1 += len(first & set(expected))
        top3 += len(shown & set(expected))

        for item in response.items:
            if item.status == "matched" and item.matches[0].sku not in expected:
                wrong_but_sure += 1
                problems.append(f"{case['id']}: sure about {item.matches[0].sku}, which is wrong")
        for sku in set(expected) - first:
            problems.append(f"{case['id']}: {sku} not ranked first")

        not_available += case["not_available"]
        unsure = sum(
            i.status == "needs_review" and not ({m.sku for m in i.matches[:1]} & set(expected))
            for i in response.items
        )
        flagged += min(unsure, case["not_available"])
    return {
        "mode": pipeline.mode,
        "cases": len(cases),
        "top1": (top1, total),
        "top3": (top3, total),
        "flagged": (flagged, not_available),
        "wrong_but_sure": wrong_but_sure,
        "median_ms": statistics.median(latencies),
        "max_ms": max(latencies),
        "cost": None if None in costs else sum(costs),
        "problems": problems,
    }


def main() -> None:
    cases = json.loads((Path(__file__).parent / "cases.json").read_text(encoding="utf-8"))
    # A fresh in-memory database filled from catalog.pdf, so products added or changed
    # through the API never change the scores, and the numbers stay comparable over time.
    r = evaluate(QuotePipeline(replace(settings, database_url="sqlite://")), cases)

    def share(pair):
        return f"{pair[0]}/{pair[1]} ({pair[0] / pair[1]:.0%})"

    print(f"Mode: {r['mode']}   Requests: {r['cases']}")
    print(f"Top-1:                     {share(r['top1'])}")
    print(f"Top-3:                     {share(r['top3'])}")
    print(f"Unavailable items flagged: {share(r['flagged'])}")
    print(f"Wrong, but sure:           {r['wrong_but_sure']}")
    print(f"Latency:                   median {r['median_ms']:.0f} ms, max {r['max_ms']} ms")
    cost = "set the PRICE_ values in .env" if r["cost"] is None else f"${r['cost']:.6f} in total"
    print(f"Estimated cost:            {cost}")
    if r["problems"]:
        print("\nTo look at:")
        for problem in r["problems"]:
            print(f"  - {problem}")


if __name__ == "__main__":
    main()
