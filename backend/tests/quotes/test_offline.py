"""Checks the rule-based extraction used when there is no API key."""
from app.quotes.offline import extract_offline


def test_offline_extraction_keeps_sizes_with_their_item():
    request = extract_offline("Need 2 x pallet truck, 1500 kg and 3 x helmets, delivery by 5 May")
    assert [(i.quantity, i.description) for i in request.items] == [
        (2, "pallet truck, 1500 kg"),
        (3, "helmets"),
    ]
    assert request.needed_by == "5 May"
