import pandas as pd
import pytest

from spam_detector.preprocess import clean_text, normalize_label


@pytest.mark.parametrize(("value", "expected"), [("spam", 1), ("HAM", 0), (1, 1), (0, 0)])
def test_normalize_label(value, expected):
    assert normalize_label(value) == expected


def test_reject_unknown_label():
    with pytest.raises(ValueError):
        normalize_label("maybe")


def test_clean_text():
    assert clean_text("  hello\\n   world  ") == "hello world"


def test_missing_text_becomes_empty():
    assert clean_text(float("nan")) == ""
