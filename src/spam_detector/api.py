"""Minimal FastAPI service for a locally trained spam model."""

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from spam_detector.predict import predict_email

app = FastAPI(title="Email Spam Detection API", version="0.1.0")


class EmailRequest(BaseModel):
    text: str = Field(min_length=1, max_length=100_000)


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/predict")
def predict(request: EmailRequest) -> dict:
    try:
        return predict_email(request.text)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
