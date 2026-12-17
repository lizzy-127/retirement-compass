"""Tiny proxy so the browser never sees the AI API key."""
import os

import requests
from flask import Flask, jsonify, request

SYSTEM = """You are a Senior Investment Specialist supporting a licensed Financial Intermediary on a platform modelled on
Glacier by Sanlam (Cape Town, South Africa).
Write a crisp, institutional-grade client review brief in plain text with clean section headings.
Include exactly three sections: 1. COMPLIANCE & RISK VERDICT  2. KEY ACTION ITEMS  3. CLIENT TALKING POINTS
Reference South African regulatory context (Pension Funds Act Regulation 28, the ASISA 4%-5% sustainable
living-annuity drawdown guideline, SARB offshore limits, ZAR/USD exposure) where relevant. Be concise and actionable."""

MODEL = os.environ.get("GEMINI_MODEL", "gemini-3-flash-preview")
URL = "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent"

app = Flask(__name__)


@app.post("/api/brief")
def brief():
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        return jsonify(error="GEMINI_API_KEY is not set on the server."), 503
    prompt = (request.get_json(silent=True) or {}).get("prompt")
    if not isinstance(prompt, str) or not 1 <= len(prompt) <= 6000:
        return jsonify(error="prompt must be a string of 1-6000 characters."), 400
    try:
        r = requests.post(
            URL.format(MODEL), headers={"x-goog-api-key": key}, timeout=30,
            json={"contents": [{"parts": [{"text": prompt}]}], "systemInstruction": {"parts": [{"text": SYSTEM}]}},
        )
        r.raise_for_status()
        text = r.json()["candidates"][0]["content"]["parts"][0]["text"]
    except (requests.RequestException, KeyError, IndexError, ValueError):
        return jsonify(error="AI service unavailable."), 502
    return jsonify(text=text)


if __name__ == "__main__":
    app.run(port=5001)
