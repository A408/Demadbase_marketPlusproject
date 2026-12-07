"""Input validation and text preparation helpers."""

import re
from typing import Any

import pandas as pd

LABEL_MAP = {"spam": 1, "ham": 0, "1": 1, "0": 0}


def normalize_label(value: Any) -> int:
    """Convert supported spam/ham labels to 1 (spam) or 0 (ham)."""
    key = str(value).strip().lower()
    if key not in LABEL_MAP:
        raise ValueError(f"Unsupported label {value!r}; use spam/ham or 1/0")
    return LABEL_MAP[key]


def clean_text(value: Any) -> str:
    """Normalize whitespace while preserving useful email text and URLs."""
    if pd.isna(value):
        return ""
    text = str(value)
    text = re.sub(r"\\s+", " ", text)
    return text.strip()


def load_dataset(csv_path: str) -> pd.DataFrame:
    """Load a CSV containing label and text, or subject/body columns."""
    frame = pd.read_csv(csv_path)
    if "label" not in frame.columns:
        raise ValueError("CSV must contain a 'label' column")
    text_columns = [column for column in ("subject", "body", "text") if column in frame.columns]
    if not text_columns:
        raise ValueError("CSV must contain at least one of: text, subject, body")
    frame["text"] = frame[text_columns].fillna("").astype(str).agg(" ".join, axis=1).map(clean_text)
    frame["label"] = frame["label"].map(normalize_label)
    frame = frame.loc[frame["text"].str.len() > 0, ["text", "label"]].drop_duplicates()
    if frame["label"].nunique() != 2:
        raise ValueError("Dataset must contain both ham and spam examples")
    return frame.reset_index(drop=True)
