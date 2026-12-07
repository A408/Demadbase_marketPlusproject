# AI-Powered Email Spam & Phishing Detection System

An email-security project that uses Machine Learning, Deep Learning, and Natural Language Processing (NLP) to classify unwanted email and identify potential phishing indicators.

## Project Overview

Spam and phishing emails can expose users to scams, malicious links, and credential theft. This project aims to analyze email content and relevant indicators to help distinguish legitimate messages from suspicious ones.

The system treats **spam/ham classification** and **phishing-risk assessment** as related but separate tasks. A reliable phishing assessment requires suitable phishing-labelled examples and, where available, sender and URL features. A text-only prediction should be treated as an indicator—not proof that an email is safe or malicious.

## Objectives

- Classify emails as **Spam** or **Ham (Legitimate)**.
- Identify potential phishing indicators.
- Apply NLP techniques to email subject and body text.
- Compare traditional ML and deep-learning models.
- Report prediction confidence and explainable warning indicators.
- Present analysis through an interactive dashboard.

## Technology Stack

| Area | Planned technologies |
|---|---|
| Language | Python |
| Machine Learning | Scikit-learn |
| Deep Learning | PyTorch |
| NLP | NLTK, Hugging Face Transformers |
| Backend API | FastAPI |
| Frontend | React |
| Database | PostgreSQL |

## Models to Evaluate

### Traditional machine learning

1. **Naive Bayes** — a strong baseline for text classification.
2. **Support Vector Machine (SVM)** — learns decision boundaries between email classes.
3. **Random Forest** — combines decision trees for classification.

### Deep learning

1. **LSTM** — learns sequential patterns in email text.
2. **DistilBERT** — uses contextual language representations for text classification.

DistilBERT is a candidate model, not an assumed winner. The final model should be selected using validation results, test performance, reliability, and computational cost.

## Planned Workflow

1. Collect and inspect suitable email datasets.
2. Clean the data and examine class balance and duplicates.
3. Split data into training, validation, and test sets without duplicate-message leakage.
4. Preprocess email subject and body text.
5. Train baseline ML models and evaluate their performance.
6. Train and evaluate selected deep-learning models.
7. Analyze available sender and URL indicators for phishing risk.
8. Expose predictions through a backend API.
9. Display results and model metrics in a dashboard.

## Classification Tasks

- **Spam:** unwanted or unsolicited email.
- **Ham:** legitimate email.
- **Phishing risk:** indicators that an email may be attempting fraud or credential theft.

Spam classification alone does not establish whether a message is phishing. The phishing task needs appropriate labelled data and relevant features.

## Planned Project Structure

```text
AI-Email-Spam-Detection/
├── dataset/
│   ├── raw/
│   └── processed/
├── notebooks/
│   ├── data_exploration.ipynb
│   └── model_experiments.ipynb
├── models/
├── src/
│   ├── preprocessing/
│   ├── feature_extraction/
│   ├── training/
│   ├── prediction/
│   └── evaluation/
├── backend/
│   └── main.py
├── frontend/
├── tests/
├── requirements.txt
├── .gitignore
└── README.md
```

## Potential Datasets

- [SpamAssassin Public Corpus](https://spamassassin.apache.org/old/publiccorpus/)
- [Enron Email Dataset](https://www.cs.cmu.edu/~enron/)
- [TREC Spam Track](https://trec.nist.gov/data/spam.html)

Before training, inspect dataset licences and permitted uses, clean the data, identify duplicates, and check label quality. Keep related or duplicate messages in the same split to reduce data leakage.

## Model Evaluation

Evaluate models using:

- Precision
- Recall
- F1-score
- Confusion matrix
- Accuracy
- Inference time

For email security, review false negatives and false positives—not accuracy alone. Report results on data that was not used for training or model selection.

## Planned Features

- Email subject and body analysis.
- Spam/ham classification.
- Phishing-risk indicators.
- Suspicious-word highlighting.
- URL and sender indicator analysis.
- Model-performance comparison.
- Prediction history.
- Interactive security dashboard.

## Privacy and Security

- Never ask users to provide their email account passwords.
- Use authorized access and obtain consent before processing email.
- Avoid storing email content unless it is necessary.
- Validate uploaded files and user input.
- Protect API endpoints and database access.
- Present model outputs as risk indicators, not definitive security guarantees.

## Getting Started

Clone this repository:

```bash
git clone https://github.com/A408/datascinece.git
cd datascinece
```

Create and activate a virtual environment.

**Windows (PowerShell):**

```powershell
py -m venv .venv
.venv\\Scripts\\Activate.ps1
```

**Windows (Git Bash):**

```bash
py -m venv .venv
source .venv/Scripts/activate
```

Install dependencies after the project’s `requirements.txt` has been added:

```bash
py -m pip install -r requirements.txt
```

The backend command below will work once `backend/main.py` and its dependencies have been implemented:

```bash
py -m uvicorn backend.main:app --reload
```

## Development Roadmap

1. Dataset exploration and preprocessing.
2. Baseline ML models.
3. Deep-learning experiments.
4. Evaluation and model selection.
5. Phishing indicator analysis.
6. FastAPI backend.
7. React dashboard and integration.
8. Testing, documentation, and deployment.

## Project Status

**Current stage:** Planning and initial documentation. The implementation will be developed incrementally, beginning with dataset exploration and preprocessing.

## License

No open-source licence has been added yet. Add a suitable licence before distributing or accepting reuse of the project.
