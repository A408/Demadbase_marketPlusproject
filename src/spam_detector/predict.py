"""Load the trained model and classify one email message."""

from pathlib import Path

import joblib


def predict_email(text: str, model_path: str = "artifacts/spam_pipeline.joblib") -> dict:
    if not text or not text.strip():
        raise ValueError("Email text cannot be empty")
    path = Path(model_path)
    if not path.exists():
        raise FileNotFoundError(f"Model not found at {path}. Train the model first.")
    model = joblib.load(path)
    prediction = int(model.predict([text])[0])
    return {
        "label": "spam" if prediction == 1 else "ham",
        "is_spam": prediction == 1,
        "notice": "This text-only prediction is not a phishing verdict or a guarantee of email safety.",
    }
