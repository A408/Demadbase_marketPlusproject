# Architecture

## Current MVP
1. A labelled CSV provides email text and a spam/ham label.
2. `src/spam_detector/train.py` validates and normalizes the input.
3. A stratified train/test split is created before feature fitting.
4. TF-IDF vectorization and candidate classifiers are evaluated in sklearn Pipelines.
5. The best candidate by held-out spam-class F1 is saved under `artifacts/`.
6. `src/spam_detector/api.py` exposes a prediction endpoint using the saved pipeline.

## Input data contract
CSV must contain:
- `text` or `subject` and/or `body`
- `label`, with values `spam` or `ham` (also accepts `1`/ `0`)

Do not include private mailboxes or secrets. Use a public, appropriately licensed dataset.

## Scope and limitations
This MVP classifies message text as spam or ham. It does not verify sender identity, inspect DNS/domain reputation, safely resolve URLs, or detect phishing with a dedicated labelled model. A ham prediction is not a guarantee of safety.

## Next stages
- Add dataset provenance and license documentation.
- Add duplicate analysis and stronger leakage-resistant splitting.
- Compare more models and tune thresholds using validation data.
- Add separately labelled phishing examples and sender/URL features.
- Add authentication, rate limits, logging controls, and a frontend before production use.
