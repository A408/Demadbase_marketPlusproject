# AI-Powered Email Spam & Phishing Detection System

An intelligent email security application that uses Machine Learning, Deep Learning, and Natural Language Processing (NLP) to identify spam, legitimate emails, and potential phishing attempts.

## Project Overview

Email spam and phishing attacks are major cybersecurity challenges. Traditional spam filters can struggle to identify sophisticated messages that use misleading language and suspicious links.

This project aims to develop an AI-powered system that analyzes email content and identifies potentially harmful messages using ML and DL models.

## Objectives

- Detect unwanted and suspicious emails.
- Identify potential phishing attempts.
- Classify emails as Spam or Ham (Legitimate).
- Analyze email content using NLP.
- Compare multiple ML and DL algorithms.
- Provide prediction confidence and suspicious indicators.
- Display email analysis results through an interactive dashboard.

## Technologies & Concepts

| Category | Technology |
|---|---|
| Programming Language | Python |
| Machine Learning | Scikit-learn |
| Deep Learning | PyTorch |
| NLP | NLTK, Hugging Face Transformers |
| Primary Model Candidate | DistilBERT |
| ML Algorithms | Naive Bayes, SVM, Random Forest |
| DL Models | LSTM, DistilBERT |
| Backend | FastAPI |
| Frontend | React |
| Database | PostgreSQL |

## Machine Learning Models

The system will compare:

1. **Naive Bayes:** Probabilistic spam classification.
2. **Support Vector Machine (SVM):** Separates spam and legitimate email patterns.
3. **Random Forest:** Classifies emails using multiple decision trees.

## Deep Learning Models

1. **LSTM:** Learns sequential patterns in email text.
2. **DistilBERT:** Uses contextual language representations to understand email content.

DistilBERT will be evaluated as the primary deep learning candidate. The final model will be selected using validation and test results rather than assuming the most complex model is best.

## System Workflow

1. Receive email input.
2. Extract email subject, body, sender and URLs.
3. Preprocess and clean email text.
4. Perform tokenization and feature extraction.
5. Analyze email using trained ML and DL models.
6. Evaluate suspicious URLs and sender indicators.
7. Generate classification and risk assessment.
8. Display the results on the dashboard.

## Classification Categories

- **Spam:** Unwanted or unsolicited email.
- **Ham:** Legitimate email.
- **Phishing Risk:** Email containing indicators of credential theft or fraud.

Spam/ham classification and phishing-risk assessment are related but distinct tasks. Phishing labels and suitable URL/sender features will be required to train and evaluate a reliable phishing detector.

## Project Structure

```text
AI-Email-Spam-Detection/
├── dataset/
│   ├── raw/
│   └── processed/
├── notebooks/
│   ├── data_exploration.ipynb
│   └── model_experiments.ipynb
├── models/
│   ├── naive_bayes/
│   ├── svm/
│   ├── random_forest/
│   └── distilbert/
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

## Dataset

Potential datasets include:

- SpamAssassin Public Corpus
- Enron Email Dataset
- TREC Spam Collections

Datasets will be inspected, cleaned, labelled, and divided into training, validation, and testing sets. Splits should avoid duplicate or closely related messages appearing across different sets.

## Model Evaluation

Models will be compared using:

- Accuracy
- Precision
- Recall
- F1-score
- Confusion matrix
- Inference time

For security classification, precision and recall are especially important. The final model will be selected based on performance, reliability, and computational requirements.

## Key Features

- Email text analysis.
- Spam and legitimate email classification.
- Phishing risk identification.
- Suspicious keyword detection.
- URL risk analysis.
- Model performance comparison.
- Prediction history.
- Interactive security dashboard.

## Security & Privacy

- Do not request or store email passwords.
- Avoid retaining sensitive email content unnecessarily.
- Validate uploaded files and input data.
- Treat model predictions as risk indicators, not definitive proof.
- Protect API endpoints and database access.
- Use authorized email access and respect user consent.

## Installation

Clone the repository:

```bash
git clone <your-repository-url>
cd AI-Email-Spam-Detection
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate it on Windows:

```bash
venv\\Scripts\\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Run the backend (after implementing `backend/main.py`):

```bash
uvicorn backend.main:app --reload
```

## Future Enhancements

- Real-time email threat analysis.
- Gmail integration with user authorization.
- Advanced phishing URL detection.
- Multilingual spam detection.
- Explainable AI for prediction decisions.
- Model improvement using verified feedback.

## Project Status

**Development Stage:** Planning and implementation.

The project will be developed incrementally, starting with dataset exploration and preprocessing, followed by traditional machine learning models, deep learning, model evaluation, and full-stack integration.

## License

This project is intended for educational and research purposes. Add an appropriate open-source license before public distribution.
