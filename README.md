# AI-Powered Email Spam Detection System

A learning project that classifies email text as **spam** or **ham** using TF-IDF and classical machine-learning models. It includes a small API for predictions after a model has been trained.

> **Scope:** the current MVP is a text-only spam classifier. It is not a dedicated phishing detector and cannot verify sender identity, domain reputation, or URL safety. A ham result is not proof that an email is safe.

## Current status

- [x] Python project scaffold
- [x] CSV validation and text preparation
- [x] TF-IDF + Multinomial Naive Bayes baseline
- [x] TF-IDF + Linear SVM comparison
- [x] Held-out evaluation report
- [x] FastAPI prediction endpoint
- [ ] Add a public dataset with documented source and license
- [ ] Train and review real-world results
- [ ] Add dedicated phishing dataset and URL/sender analysis

## Requirements

- Python 3.10+
- pip

## Setup (Windows PowerShell)

```powershell
py -3.10 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

If PowerShell blocks activation, run `Set-ExecutionPolicy -Scope Process Bypass` in that terminal, then activate again.

## Dataset format

Create `data/raw/emails.csv` with a `label` column and either a `text` column or `subject` and/or `body` columns. Labels may be `spam`/`ham` or `1`/`0`.

See [dataset instructions](data/README.md). Do not commit private mailbox exports.

## Train and evaluate

From the repository root:

```powershell
$env:PYTHONPATH = "src"
python -m spam_detector.train --data data/raw/emails.csv
```

The script compares two pipelines and selects the model with the best held-out spam-class F1. It saves:
- `artifacts/spam_pipeline.joblib`
- `artifacts/metrics.json`

The test split is stratified and TF-IDF is fitted only on the training split. Review duplicates and dataset provenance before treating metrics as reliable.

## Run the API

Train the model first, then:

```powershell
$env:PYTHONPATH = "src"
uvicorn spam_detector.api:app --reload
```

- Health: http://127.0.0.1:8000/health
- Interactive docs: http://127.0.0.1:8000/docs
- Prediction: POST http://127.0.0.1:8000/predict with JSON `{"text":"Your email content"}`

## Tests

```powershell
$env:PYTHONPATH = "src"
python -m pytest -q
```

## Project structure

```
src/spam_detector/   # preprocessing, training, prediction, API
tests/               # automated tests
data/raw/            # local dataset (not committed)
docs/                # architecture and task checklists
artifacts/           # generated model and metrics (not committed)
AGENTS.md            # instructions for contributors and coding agents
```

## Security and privacy

Use public, licensed datasets. Do not store email passwords, API keys, or private mailbox content in the repository. Add authentication, rate limiting, retention controls, and secure deployment configuration before exposing an API publicly. Treat all classifications as risk indicators, not certainty.

## Roadmap

1. Document dataset provenance and inspect class balance, duplicates, and missing data.
2. Train baseline models and review false positives/false negatives.
3. Improve validation and compare additional models.
4. Build a separate phishing-risk component using suitable labelled phishing examples and sender/URL/domain signals.
5. Add frontend, authentication, monitoring, and privacy controls.
