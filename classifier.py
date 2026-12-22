#!/usr/bin/env python3
"""
Civic AI Categorization & Priority Suggestion Service
-----------------------------------------------------
Lightweight, zero-dependency Python text classifier using weighted
Naive Bayes / TF-IDF-style token & phrase scoring to automatically:
  1. Categorize public grievance descriptions
  2. Route complaints to the responsible municipal department
  3. Suggest priority (High / Medium / Low) based on urgency and severity
  4. Provide confidence scores and explainable keyword matches

Usage:
  python classifier.py --text "Streetlight is not working near the bus stand"
  echo '{"text": "Garbage has not been collected near the bus stand"}' | python classifier.py
  python classifier.py --test
"""

import argparse
import json
import math
import re
import sys
from typing import Dict, List, Tuple

# Category definitions with unigram, bigram/phrase weights, and department routing
CATEGORIES: List[Dict] = [
    {
        "category": "Garbage Collection",
        "department": "Sanitation",
        "department_code": "SAN",
        "base_priority": "Medium",
        "keywords": {
            "garbage": 3.8, "trash": 3.5, "waste": 3.4, "rubbish": 3.4,
            "litter": 3.0, "dump": 3.2, "dumping": 3.5, "dustbin": 3.4,
            "bin": 2.3, "bins": 2.5, "debris": 2.4, "plastic": 2.2,
            "compost": 2.0, "sanitation": 3.6, "sweeping": 3.2, "sweep": 2.5,
            "sweeper": 3.2, "uncollected": 3.5, "overflowing": 2.2, "smell": 2.2,
            "foul": 2.3, "stink": 2.8, "stinking": 3.0, "rot": 2.5,
            "rotting": 2.9, "dead": 2.2, "carcass": 3.8, "filth": 3.2,
            "dirty": 2.0, "unhygienic": 3.0, "flies": 2.4, "mosquitoes": 1.8,
            "stray": 1.5, "scrap": 2.2, "clean": 1.4, "cleaning": 1.8,
            "collect": 1.6, "collected": 2.0, "collection": 2.2, "disposal": 3.2,
            "landfill": 3.4, "biomedical": 4.0, "medical": 1.8, "kachra": 3.8,
        },
        "phrases": {
            "garbage has not been collected": 5.5,
            "garbage not collected": 5.0,
            "garbage accumulation": 5.2,
            "waste pile": 4.2,
            "trash bin": 3.8,
            "overflowing bin": 4.5,
            "dead animal": 4.8,
            "open dumping": 4.5,
            "bad smell": 2.6,
            "not swept": 3.8,
            "solid waste": 4.5,
        },
    },
    {
        "category": "Streetlight Issue",
        "department": "Electrical Maintenance",
        "department_code": "ELE",
        "base_priority": "Medium",
        "keywords": {
            "streetlight": 4.6, "streetlights": 4.6, "lamp": 3.5, "lamppost": 4.2,
            "light": 2.8, "lights": 3.0, "lighting": 3.2, "bulb": 3.6,
            "led": 2.8, "pole": 3.0, "poles": 3.0, "electric": 3.4,
            "electrical": 3.8, "electricity": 3.0, "wire": 3.4, "wires": 3.6,
            "cable": 2.8, "cables": 2.8, "spark": 3.8, "sparking": 4.4,
            "short": 2.0, "circuit": 2.8, "transformer": 4.0, "flickering": 3.8,
            "flicker": 3.4, "dark": 2.8, "darkness": 3.0, "night": 1.8,
            "power": 2.6, "outage": 2.8, "shock": 3.8, "voltage": 3.0,
            "fuse": 3.2, "timer": 2.2, "fixture": 2.8, "mast": 3.0,
            "signal": 1.8, "switch": 2.2, "live": 2.0, "exposed": 2.2,
        },
        "phrases": {
            "street light": 5.0,
            "street lights": 5.0,
            "not working": 1.6,
            "light pole": 4.8,
            "electric pole": 4.8,
            "live wire": 5.2,
            "short circuit": 4.8,
            "pitch dark": 4.2,
            "power line": 4.4,
            "no light": 3.8,
            "high mast": 4.2,
            "hanging wire": 4.8,
            "burnt out": 3.4,
            "damaged streetlight": 5.5,
        },
    },
    {
        "category": "Drainage Blockage",
        "department": "Drainage",
        "department_code": "DRN",
        "base_priority": "Medium",
        "keywords": {
            "drain": 4.2, "drains": 4.2, "drainage": 4.6, "sewer": 4.5,
            "sewage": 4.5, "gutter": 4.2, "manhole": 4.5, "clog": 3.6,
            "clogged": 4.0, "block": 2.0, "blocked": 3.2, "blockage": 3.8,
            "choked": 4.0, "overflow": 3.2, "overflowing": 3.2, "stagnant": 3.4,
            "flood": 3.6, "flooding": 3.8, "flooded": 3.8, "waterlogging": 4.4,
            "waterlogged": 4.2, "stormwater": 4.2, "culvert": 4.0, "sludge": 3.8,
            "silt": 3.4, "nala": 4.0, "grate": 2.8, "cover": 1.6,
            "mosquitoes": 2.2, "dirty": 1.5, "smell": 1.8, "backflow": 4.0,
            "septic": 3.8,
        },
        "phrases": {
            "drainage blockage": 5.5,
            "drain blocked": 5.0,
            "drain is blocked": 5.0,
            "open manhole": 5.5,
            "missing manhole": 5.4,
            "sewage overflow": 5.4,
            "sewer overflow": 5.2,
            "water logging": 4.8,
            "stagnant water": 4.6,
            "gutter blocked": 5.0,
            "storm water": 4.4,
            "foul water": 4.2,
            "broken drain": 4.8,
        },
    },
    {
        "category": "Water Supply",
        "department": "Water Supply",
        "department_code": "WTR",
        "base_priority": "Medium",
        "keywords": {
            "water": 3.6, "drinking": 3.2, "tap": 3.4, "taps": 3.4,
            "pipe": 3.2, "pipes": 3.2, "pipeline": 4.0, "supply": 3.2,
            "leak": 3.4, "leaking": 3.6, "leakage": 3.8, "burst": 3.4,
            "dry": 2.4, "pressure": 3.0, "tank": 3.0, "borewell": 3.8,
            "handpump": 3.6, "pump": 2.6, "valve": 3.0, "meter": 2.6,
            "contaminated": 4.2, "contamination": 4.2, "muddy": 3.4, "brown": 2.2,
            "yellow": 1.8, "chlorine": 3.0, "potable": 3.6, "tanker": 3.6,
            "interruption": 3.4, "shortage": 3.6, "irregular": 2.8, "overhead": 2.4,
            "hydrant": 3.2, "connection": 2.0, "motor": 2.2,
        },
        "phrases": {
            "no water": 5.2,
            "water supply": 5.0,
            "water leakage": 5.2,
            "pipe burst": 5.2,
            "broken pipe": 4.8,
            "low pressure": 4.2,
            "dirty water": 4.8,
            "contaminated water": 5.4,
            "drinking water": 4.8,
            "water shortage": 5.0,
            "water cut": 4.6,
            "water interruption": 5.0,
            "main line": 3.8,
            "leaking tap": 4.5,
        },
    },
    {
        "category": "Road Damage",
        "department": "Roads",
        "department_code": "RDS",
        "base_priority": "Medium",
        "keywords": {
            "road": 4.0, "roads": 4.0, "pothole": 4.8, "potholes": 4.8,
            "pit": 2.6, "crater": 3.8, "crack": 3.0, "cracks": 3.2,
            "cracked": 3.2, "asphalt": 3.8, "tar": 3.0, "concrete": 2.4,
            "pavement": 3.8, "footpath": 4.0, "sidewalk": 4.0, "street": 2.4,
            "lane": 2.4, "highway": 3.4, "junction": 2.8, "crossing": 2.4,
            "zebra": 3.2, "divider": 3.6, "bumper": 3.0, "speedbreaker": 3.8,
            "broken": 2.0, "damaged": 2.0, "uneven": 3.2, "caved": 4.0,
            "sinkhole": 4.6, "erosion": 3.2, "gravel": 2.8, "mud": 1.8,
            "curb": 3.2, "resurface": 3.8, "patch": 2.4, "barricade": 2.8,
            "signboard": 2.6, "bridge": 3.0, "flyover": 3.2, "bump": 2.6,
        },
        "phrases": {
            "road damage": 5.5,
            "broken road": 5.0,
            "damaged road": 5.0,
            "deep pothole": 5.4,
            "huge pothole": 5.4,
            "speed breaker": 4.6,
            "road caved": 5.2,
            "cave in": 4.8,
            "zebra crossing": 4.4,
            "broken footpath": 4.8,
            "damaged pavement": 4.8,
            "uneven road": 4.6,
            "traffic accident": 3.5,
            "main road": 2.8,
        },
    },
    {
        "category": "General Civic Issue",
        "department": "Municipal Administration",
        "department_code": "ADM",
        "base_priority": "Low",
        "keywords": {
            "park": 3.0, "bench": 3.0, "tree": 3.0, "fallen": 2.6,
            "branch": 2.8, "encroachment": 3.8, "illegal": 3.2, "parking": 3.0,
            "noise": 3.4, "loud": 2.8, "banner": 2.8, "poster": 2.6,
            "graffiti": 3.2, "vandalism": 3.4, "stray": 2.6, "dog": 2.6,
            "dogs": 2.8, "monkey": 2.6, "toilet": 3.6, "restroom": 3.6,
            "urinal": 3.6, "public": 1.8, "fence": 2.6, "wall": 2.0,
            "playground": 3.0, "building": 2.0, "unsafe": 2.2, "stray": 2.6,
            "hoarding": 3.4,
        },
        "phrases": {
            "fallen tree": 4.5,
            "public toilet": 4.8,
            "illegal parking": 4.5,
            "noise pollution": 4.5,
            "stray dogs": 4.2,
            "park bench": 4.0,
            "illegal hoarding": 4.4,
        },
    },
]

HIGH_PRIORITY_TERMS = {
    "urgent": 3.0, "emergency": 4.0, "immediately": 3.0, "immediate": 2.8,
    "danger": 3.5, "dangerous": 3.5, "hazard": 3.5, "hazardous": 3.5,
    "accident": 3.8, "accidents": 3.8, "injured": 4.0, "injury": 3.8,
    "spark": 3.4, "sparking": 3.8, "fire": 4.0, "shock": 3.8,
    "electrocution": 4.5, "flood": 3.2, "flooding": 3.4, "flooded": 3.2,
    "sinkhole": 4.2, "collapsed": 4.0, "collapse": 3.8, "burst": 3.2,
    "contaminated": 3.8, "contamination": 3.8, "disease": 3.2, "toxic": 3.8,
    "severe": 3.0, "critical": 3.5, "major": 2.4, "huge": 2.2,
    "massive": 2.8, "blocked": 1.2, "overflowing": 2.0, "school": 2.2,
    "hospital": 2.8, "clinic": 2.4, "elderly": 2.2, "children": 2.2,
    "child": 2.2, "ambulance": 3.2, "carcass": 2.8, "epidemic": 3.6,
    "dengue": 3.2, "malaria": 3.0, "choked": 1.6, "caved": 3.5,
}

HIGH_PRIORITY_PHRASES = {
    "open manhole": (4.5, "Open manhole poses an immediate fall hazard."),
    "missing manhole": (4.5, "Missing manhole cover creates a severe safety risk."),
    "live wire": (5.0, "Exposed live wire creates an electrocution hazard."),
    "hanging wire": (3.8, "Hanging electrical wire risks public safety."),
    "short circuit": (3.8, "Short circuit poses a fire and electrical hazard."),
    "pipe burst": (3.6, "Active pipe burst causes water loss and flooding."),
    "sewage overflow": (3.4, "Sewage overflow creates an urgent sanitation and health risk."),
    "contaminated water": (4.0, "Contaminated water directly threatens public health."),
    "dirty water": (3.0, "Dirty water supply may cause waterborne illness."),
    "no water": (3.2, "Complete water supply outage affects essential daily needs."),
    "deep pothole": (3.2, "Deep pothole creates a high risk of road accidents."),
    "huge pothole": (3.2, "Large pothole poses a hazard to motorists and cyclists."),
    "dead animal": (3.2, "Unremoved carcass poses an immediate public health concern."),
    "fallen tree": (3.4, "Fallen tree can obstruct traffic and damage property."),
    "pitch dark": (2.8, "Complete darkness reduces pedestrian and traffic safety."),
    "for days": (2.2, "Unresolved multi-day issue requires expedited response."),
    "two days": (1.8, "Ongoing for multiple days."),
    "3 days": (2.2, "Ongoing for several days."),
    "three days": (2.2, "Ongoing for several days."),
    "a week": (2.8, "Unresolved for about a week."),
    "last week": (2.8, "Issue has persisted since last week."),
    "1 week": (2.8, "Issue has persisted for a week."),
    "main road": (1.8, "Located on a high-traffic main road."),
    "bus stand": (1.6, "High-footfall public location (bus stand)."),
    "railway station": (1.8, "High-footfall transit hub."),
    "near school": (2.6, "Proximity to school increases public safety urgency."),
    "near hospital": (3.0, "Proximity to hospital requires priority resolution."),
    "biomedical waste": (4.0, "Hazardous biomedical waste needs immediate clearance."),
    "road caved": (4.2, "Road cave-in poses severe structural and traffic danger."),
}

LOW_PRIORITY_TERMS = {
    "minor": 2.4, "small": 1.8, "slight": 2.2, "tiny": 2.2,
    "cosmetic": 2.6, "faded": 2.2, "suggestion": 2.5, "request": 1.2,
    "paint": 1.6, "bench": 1.2, "repaint": 2.2, "trim": 1.6,
    "trimming": 1.6, "occasionally": 1.6, "sometimes": 1.2,
}

STOPWORDS = {
    "the", "is", "are", "was", "were", "a", "an", "and", "or", "in", "on",
    "at", "to", "for", "of", "with", "near", "by", "from", "this", "that",
    "it", "its", "has", "have", "had", "not", "been", "be", "very", "there",
    "our", "my", "we", "please", "kindly", "here", "since", "about", "as",
}


def normalize(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def tokenize(text: str) -> List[str]:
    norm = normalize(text)
    return [t for t in norm.split(" ") if t and t not in STOPWORDS]


def classify(text: str) -> Dict:
    cleaned = normalize(text)
    tokens = tokenize(text)
    token_set = set(tokens)

    if not cleaned:
        return {
            "category": "General Civic Issue",
            "department": "Municipal Administration",
            "department_code": "ADM",
            "priority": "Low",
            "confidence": 0,
            "priority_reason": "Please enter a complaint description to analyze.",
            "matched_keywords": [],
            "category_scores": [],
            "engine": "python-tfidf-nb",
        }

    # Score every category using phrase + unigram TF-weighted signals
    scores: List[Tuple[Dict, float, List[str]]] = []
    for cat in CATEGORIES:
        score = 0.0
        matched: List[str] = []

        # Phrase matches (stronger semantic signal)
        for phrase, weight in cat["phrases"].items():
            if phrase in cleaned:
                score += weight
                matched.append(phrase)

        # Token matches with sublinear TF scaling (1 + log(tf))
        for tok in token_set:
            if tok in cat["keywords"]:
                tf = tokens.count(tok)
                scaled = cat["keywords"][tok] * (1.0 + 0.35 * math.log(tf))
                score += scaled
                if tok not in matched:
                    matched.append(tok)

        scores.append((cat, round(score, 2), matched))

    scores.sort(key=lambda item: item[1], reverse=True)
    top_cat, top_score, top_matched = scores[0]
    second_score = scores[1][1] if len(scores) > 1 else 0.0

    # Fallback when nothing matches well
    if top_score < 1.5:
        general = next(c for c in CATEGORIES if c["category"] == "General Civic Issue")
        top_cat = general
        top_matched = []
        confidence = 42
    else:
        # Softmax-inspired confidence calibrated for short civic text
        exp_scores = [math.exp(min(s[1] * 0.22, 16)) for s in scores]
        total_exp = sum(exp_scores)
        raw_prob = exp_scores[0] / total_exp if total_exp else 0.5
        margin_boost = min((top_score - second_score) * 0.012, 0.08)
        length_boost = min(len(top_matched) * 0.018, 0.08)
        confidence = int(round(max(52.0, min(97.0, (raw_prob * 86) + (margin_boost * 100) + (length_boost * 100)))))

    # Priority assessment
    priority_score = 0.0
    reasons: List[str] = []

    for phrase, (weight, reason) in HIGH_PRIORITY_PHRASES.items():
        if phrase in cleaned:
            priority_score += weight
            if reason not in reasons:
                reasons.append(reason)

    matched_urgency = []
    for tok in token_set:
        if tok in HIGH_PRIORITY_TERMS:
            priority_score += HIGH_PRIORITY_TERMS[tok]
            matched_urgency.append(tok)

    low_score = 0.0
    for tok in token_set:
        if tok in LOW_PRIORITY_TERMS:
            low_score += LOW_PRIORITY_TERMS[tok]

    # Category-specific baseline nudges
    net_priority_score = priority_score - (low_score * 0.85)
    if top_cat["category"] == "General Civic Issue":
        net_priority_score -= 1.0

    if net_priority_score >= 4.2:
        priority = "High"
        if not reasons:
            reasons.append(
                f"Detected high-urgency indicators ({', '.join(matched_urgency[:3])})."
                if matched_urgency
                else "Severity and safety impact indicate urgent attention."
            )
    elif net_priority_score >= 1.2 or (
        top_cat["base_priority"] == "Medium" and low_score < 1.8 and top_score >= 2.2
    ):
        priority = "Medium"
        if not reasons:
            reasons.append(
                f"Standard municipal service issue routed to {top_cat['department']} for timely resolution."
            )
    else:
        priority = "Low"
        if not reasons:
            reasons.append("Routine/minor civic issue with no immediate safety hazard detected.")

    # Format alternatives
    total_positive = sum(max(s[1], 0.0) for s in scores) or 1.0
    ranked = [
        {
            "category": c["category"],
            "department": c["department"],
            "score": sc,
            "share": int(round((max(sc, 0.0) / total_positive) * 100)),
        }
        for c, sc, _ in scores[:4]
        if sc > 0
    ]

    return {
        "category": top_cat["category"],
        "department": top_cat["department"],
        "department_code": top_cat["department_code"],
        "priority": priority,
        "confidence": confidence,
        "priority_reason": " ".join(reasons[:2]),
        "matched_keywords": top_matched[:6],
        "category_scores": ranked,
        "engine": "python-tfidf-nb",
    }


def run_self_test() -> None:
    samples = [
        "Garbage has not been collected near the bus stand for three days",
        "Streetlight is not working near the bus stand and the road is pitch dark",
        "Open manhole and sewage overflow near the government school",
        "No drinking water supply since yesterday due to pipe burst",
        "Deep pothole on the main road causing traffic accidents",
        "Park bench is slightly faded and needs repainting",
        "Sparking live wire hanging from an electric pole near hospital",
    ]
    results = [{"text": s, **classify(s)} for s in samples]
    print(json.dumps(results, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description="Civic Issue AI Text Classifier")
    parser.add_argument("--text", type=str, help="Complaint text to classify")
    parser.add_argument("--test", action="store_true", help="Run built-in test samples")
    args = parser.parse_args()

    if args.test:
        run_self_test()
        return

    if args.text is not None:
        result = classify(args.text)
        print(json.dumps(result))
        return

    # Read JSON or raw text from stdin
    raw = sys.stdin.read().strip()
    if not raw:
        print(json.dumps(classify("")))
        return

    try:
        payload = json.loads(raw)
        text = payload.get("text", "") if isinstance(payload, dict) else str(payload)
    except json.JSONDecodeError:
        text = raw

    print(json.dumps(classify(text)))


if __name__ == "__main__":
    main()
