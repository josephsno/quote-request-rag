"""Small text helpers used by search."""
import re

STOPWORDS = set(
    "a an and any are as at be by can could for from get give have i in is it its like me my need "
    "of on or our please quote send some that the to up us want we with would you your".split()
)
UNITS = {
    "kg": "kg", "kgs": "kg", "kilo": "kg", "kilos": "kg", "mm": "mm", "cm": "cm",
    "m": "m", "metre": "m", "metres": "m", "meter": "m", "meters": "m",
    "l": "l", "litre": "l", "litres": "l", "liter": "l", "liters": "l",
    "v": "v", "volt": "v", "volts": "v", "w": "w", "watt": "w", "watts": "w",
    "kw": "kw", "bar": "bar", "t": "t", "ton": "t", "tons": "t", "tonne": "t", "tonnes": "t",
}
MEASURE = re.compile(
    r"\b(\d+(?:\.\d+)?)\s*(" + "|".join(sorted(UNITS, key=len, reverse=True)) + r")\b"
)


def normalise(text: str) -> str:
    """Write measurements one way: '2,500 kgs' and '2.5 tonnes' both become '2500kg'."""
    text = re.sub(r"(?<=\d),(?=\d{3}\b)", "", text.lower())

    def join(found: re.Match) -> str:
        number, unit = float(found.group(1)), UNITS[found.group(2)]
        if unit == "t":
            number, unit = number * 1000, "kg"
        return f"{number:.10g}{unit}"

    return MEASURE.sub(join, text)


def specs_in(text: str) -> set[str]:
    """Measurements in the text, such as {'2500kg', '230v'}."""
    units = "|".join(sorted(set(UNITS.values()) - {"t"}, key=len, reverse=True))
    return set(re.findall(rf"\b\d+(?:\.\d+)?(?:{units})\b", normalise(text)))


def tokens(text: str) -> list[str]:
    words = re.findall(r"\d+(?:\.\d+)?[a-z]*|[a-z]+", normalise(text))
    return [_singular(word) for word in words if word not in STOPWORDS]


def _singular(word: str) -> str:
    if len(word) > 3 and word.endswith("s") and not word.endswith("ss"):
        return word[:-1]
    return word
