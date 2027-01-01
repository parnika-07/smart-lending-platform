"""Model loading, input validation and risk prediction.

The model is loaded once (cached) and never retrained here.
"""
import json
import math
from functools import lru_cache

import joblib
import pandas as pd

import config


class ValidationError(Exception):
    """Raised for invalid user input. `errors` is a list of dicts with
    the keys `field` and `message`."""

    def __init__(self, errors):
        super().__init__("; ".join(f"{e['field']}: {e['message']}" for e in errors))
        self.errors = errors


# ---------------------------------------------------------------- loading
@lru_cache(maxsize=1)
def load_pipeline():
    """Load the primary (Random Forest) pipeline: preprocessing + model."""
    return joblib.load(config.RF_MODEL_PATH)


@lru_cache(maxsize=1)
def load_metadata():
    return json.loads(config.METADATA_PATH.read_text())


# ------------------------------------------------------------- validation
def _is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def validate_features(raw):
    """Validate one borrower record.

    Returns (clean_features, ignored_fields, warnings).
    Fields that are not model features (e.g. dashboard fields such as
    monthly income or age) are ignored and reported, never used.
    """
    if not isinstance(raw, dict):
        raise ValidationError([{"field": "features",
                                "message": "must be a JSON object"}])
    errors, clean = [], {}
    for name in config.FEATURE_COLUMNS:
        if name not in raw or raw[name] is None:
            errors.append({"field": name, "message": "missing required feature"})
            continue
        value = raw[name]
        if name in config.CATEGORICAL_FEATURES:
            valid = config.VALID_CATEGORIES[name]
            if not isinstance(value, str) or value not in valid:
                errors.append({"field": name,
                               "message": f"must be one of {valid}"})
            else:
                clean[name] = value
        else:
            lo, hi = config.NUMERIC_LIMITS[name]
            if not _is_number(value):
                errors.append({"field": name, "message": "must be a number"})
            elif not lo <= value <= hi:
                errors.append({"field": name,
                               "message": f"must be between {lo} and {hi}"})
            elif name in config.INTEGER_FEATURES and float(value) != int(value):
                errors.append({"field": name, "message": "must be a whole number"})
            else:
                clean[name] = int(value) if name in config.INTEGER_FEATURES else float(value)
    if errors:
        raise ValidationError(errors)

    ignored = sorted(set(raw) - set(config.FEATURE_COLUMNS))
    warnings = []
    for name, (lo, hi) in load_metadata()["training_numeric_ranges"].items():
        if not lo <= clean[name] <= hi:
            warnings.append(
                f"{name}={clean[name]} is outside the range seen in training "
                f"({lo:g} to {hi:g}); the prediction may be unreliable.")
    return clean, ignored, warnings


def to_frame(records):
    """List of clean records -> DataFrame with columns in training order."""
    return pd.DataFrame(records, columns=config.FEATURE_COLUMNS)


# --------------------------------------------------------------- scoring
def risk_category(prob, thresholds=None):
    t = thresholds or config.RISK_THRESHOLDS
    if prob < t["low_max"]:
        return "Low"
    if prob < t["medium_max"]:
        return "Medium"
    return "High"


def predict_proba_batch(df):
    """Bad-credit probability for every row of df."""
    pipe = load_pipeline()
    bad_idx = list(pipe.named_steps["classifier"].classes_).index(config.BAD_CODE)
    return pipe.predict_proba(df)[:, bad_idx]


def prediction_from_probability(prob):
    prob = float(prob)
    code = int(prob >= config.DECISION_THRESHOLD)
    return {
        "predicted_class": config.CLASS_LABELS[code],
        "predicted_class_code": code,
        "bad_credit_probability": round(prob, 4),
        "risk_score": round(prob * 100, 1),
        "risk_category": risk_category(prob),
    }


def predict_risk(clean):
    """Predict for one validated record."""
    prob = predict_proba_batch(to_frame([clean]))[0]
    return prediction_from_probability(prob)
