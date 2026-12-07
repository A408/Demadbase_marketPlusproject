# Repository instructions

## Project purpose
Build an educational email spam/ham classifier. Phishing-risk assessment is a separate future feature and must not be claimed as implemented by the text classifier.

## Working rules
- Use small, focused changes on feature branches; never commit directly to main.
- Read the relevant source and tests before editing.
- Keep Python code compatible with Python 3.10+.
- Add or update tests for behavior changes.
- Do not commit datasets containing personal or confidential email content, model artifacts, secrets, or credentials.
- Do not claim model quality until it has been measured on a held-out test set.
- Prevent data leakage: split before fitting TF-IDF; keep duplicate/near-duplicate messages out of both train and test where feasible.
- Report precision, recall, F1-score, confusion matrix, and class distribution, not accuracy alone.
- Treat predictions as decision support, not proof that an email is malicious or safe.

## Validation
Run:
```bash
python -m pip install -r requirements.txt
python -m pytest -q
```
Train only after placing a labelled CSV at `data/raw/emails.csv`.
