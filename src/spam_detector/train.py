"""Train and evaluate baseline TF-IDF spam classifiers."""

import argparse
import json
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC

from spam_detector.preprocess import load_dataset


def train(csv_path: str, output_dir: str = "artifacts") -> dict:
    data = load_dataset(csv_path)
    if data["label"].value_counts().min() < 2:
        raise ValueError("Need at least two examples of each class for a stratified split")
    x_train, x_test, y_train, y_test = train_test_split(
        data["text"], data["label"], test_size=0.2, random_state=42, stratify=data["label"]
    )
    candidates = {
        "naive_bayes": MultinomialNB(),
        "linear_svm": LinearSVC(),
    }
    results = {}
    best_name, best_model, best_f1 = None, None, -1.0
    for name, classifier in candidates.items():
        pipeline = Pipeline([
            ("tfidf", TfidfVectorizer(lowercase=True, strip_accents="unicode", ngram_range=(1, 2), max_features=100_000)),
            ("classifier", classifier),
        ])
        pipeline.fit(x_train, y_train)
        predictions = pipeline.predict(x_test)
        score = f1_score(y_test, predictions, pos_label=1, zero_division=0)
        results[name] = {
            "accuracy": accuracy_score(y_test, predictions),
            "spam_precision": precision_score(y_test, predictions, pos_label=1, zero_division=0),
            "spam_recall": recall_score(y_test, predictions, pos_label=1, zero_division=0),
            "spam_f1": score,
            "confusion_matrix_labels_0_ham_1_spam": confusion_matrix(y_test, predictions, labels=[0, 1]).tolist(),
            "classification_report": classification_report(y_test, predictions, target_names=["ham", "spam"], zero_division=0, output_dict=True),
        }
        if score > best_f1:
            best_name, best_model, best_f1 = name, pipeline, score

    output = Path(output_dir)
    output.mkdir(parents=True, exist_ok=True)
    joblib.dump(best_model, output / "spam_pipeline.joblib")
    summary = {
        "selected_model": best_name,
        "selection_metric": "held-out spam-class F1",
        "dataset_rows_after_cleaning": len(data),
        "class_counts_0_ham_1_spam": {str(k): int(v) for k, v in data["label"].value_counts().items()},
        "test_rows": len(y_test),
        "models": results,
        "warning": "Text-only spam classification is not a dedicated phishing detector.",
    }
    (output / "metrics.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Train an email spam classifier")
    parser.add_argument("--data", default="data/raw/emails.csv", help="Path to labelled CSV")
    parser.add_argument("--output", default="artifacts", help="Directory for model and metrics")
    args = parser.parse_args()
    print(json.dumps(train(args.data, args.output), indent=2))


if __name__ == "__main__":
    main()
