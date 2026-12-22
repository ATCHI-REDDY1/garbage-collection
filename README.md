# Python AI Categorization Service

`classifier.py` is a zero-dependency Python NLP classifier that powers automatic complaint categorization, department routing, and urgency/priority suggestion.

## How It Works
- **Token & Phrase Scoring:** Uses weighted civic lexicons, phrase/bigram bonuses, and sublinear TF scaling (`1 + 0.35 * log(tf)`) to classify complaint descriptions across:
  - `Garbage Collection` → `Sanitation`
  - `Streetlight Issue` → `Electrical Maintenance`
  - `Drainage Blockage` → `Drainage`
  - `Water Supply` → `Water Supply`
  - `Road Damage` → `Roads`
  - `General Civic Issue` → `Municipal Administration`
- **Confidence Calibration:** Computes a softmax-inspired confidence percentage plus a top-margin boost.
- **Explainable Priority Engine:** Scores hazard terms, duration cues (`for days`, `last week`), and sensitive locations (`school`, `hospital`, `bus stand`, `main road`) to suggest `High`, `Medium`, or `Low` priority along with a human-readable reason.

## Standalone Usage
```bash
python ai_service/classifier.py --test
python ai_service/classifier.py --text "Streetlight is not working near the bus stand"
```

## Optional LLM / scikit-learn Upgrade
The Node.js backend (`server/src/services/aiService.js`) also supports optional `AI_API_URL` / `GEMINI_API_KEY` integration if you want to plug in an external AI API while keeping `classifier.py` as the fast local engine.
