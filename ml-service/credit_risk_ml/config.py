"""Central configuration. Every other file imports names from here so that
feature names, paths and thresholds stay consistent across the project."""
from pathlib import Path

# ----------------------------------------------------------------- paths
BASE_DIR = Path(__file__).resolve().parent
RAW_DIR = BASE_DIR / "data" / "raw"
# The UCI file is "german.data" (space separated). A comma separated copy
# named "german.csv" also works. The loader uses whichever one exists.
RAW_FILE_CANDIDATES = [RAW_DIR / "german.data", RAW_DIR / "german.csv"]
PROCESSED_DIR = BASE_DIR / "data" / "processed"
PROCESSED_PATH = PROCESSED_DIR / "german_credit_processed.csv"
TRAIN_PATH = PROCESSED_DIR / "train.csv"
TEST_PATH = PROCESSED_DIR / "test.csv"

MODELS_DIR = BASE_DIR / "models"
RF_MODEL_PATH = MODELS_DIR / "random_forest_pipeline.pkl"      # primary model
LR_MODEL_PATH = MODELS_DIR / "logistic_regression_pipeline.pkl"  # baseline
METADATA_PATH = MODELS_DIR / "model_metadata.json"

OUTPUT_DIR = BASE_DIR / "output"
EDA_DIR = OUTPUT_DIR / "eda"
EVAL_DIR = OUTPUT_DIR / "evaluation"
SHAP_DIR = OUTPUT_DIR / "shap"

# ------------------------------------------------------- reproducibility
RANDOM_STATE = 42
TEST_SIZE = 0.20
CV_FOLDS = 5

# ------------------------------------------------------------ raw columns
RAW_COLUMNS = [
    "checking_status", "duration_months", "credit_history", "purpose",
    "credit_amount", "savings_status", "employment_since", "installment_rate",
    "personal_status_sex", "other_debtors", "residence_since", "property",
    "age", "other_installment_plans", "housing", "existing_credits",
    "job", "people_liable", "telephone", "foreign_worker", "target",
]
RAW_TARGET = "target"       # raw coding: 1 = good, 2 = bad
TARGET = "bad_credit"       # our coding: 1 = bad, 0 = good
GOOD_CODE, BAD_CODE = 0, 1
CLASS_LABELS = {GOOD_CODE: "good_credit", BAD_CODE: "bad_credit"}

# Excluded because they are sensitive demographic attributes.
SENSITIVE_COLUMNS = ["personal_status_sex", "age", "foreign_worker"]
# Excluded because they are not financial (family / contact details).
NON_FINANCIAL_COLUMNS = ["telephone", "people_liable"]

# ------------------------------------------------------- model features
NUMERIC_FEATURES = [
    "duration_months", "credit_amount", "installment_rate",
    "residence_since", "existing_credits",
]
CATEGORICAL_FEATURES = [
    "checking_status", "credit_history", "purpose", "savings_status",
    "employment_since", "other_debtors", "property",
    "other_installment_plans", "housing", "job",
]
FEATURE_COLUMNS = NUMERIC_FEATURES + CATEGORICAL_FEATURES

# Numeric validation limits (min, max). Deliberately wider than the training
# range; values outside the training range only produce a warning.
NUMERIC_LIMITS = {
    "duration_months": (1, 120),
    "credit_amount": (1, 1_000_000),
    "installment_rate": (1, 4),
    "residence_since": (1, 4),
    "existing_credits": (0, 10),
}
INTEGER_FEATURES = ["duration_months", "installment_rate",
                    "residence_since", "existing_credits"]

# Valid category codes with human readable labels (UCI documentation).
CATEGORY_LABELS = {
    "checking_status": {
        "A11": "< 0 DM", "A12": "0 to < 200 DM",
        "A13": ">= 200 DM / salary assignment", "A14": "no checking account"},
    "credit_history": {
        "A30": "no credits taken / all paid back duly",
        "A31": "all credits at this bank paid back duly",
        "A32": "existing credits paid back duly till now",
        "A33": "delay in paying off in the past",
        "A34": "critical account / other credits elsewhere"},
    "purpose": {
        "A40": "car (new)", "A41": "car (used)",
        "A42": "furniture/equipment", "A43": "radio/television",
        "A44": "domestic appliances", "A45": "repairs", "A46": "education",
        "A48": "retraining", "A49": "business", "A410": "others"},
    "savings_status": {
        "A61": "< 100 DM", "A62": "100 to < 500 DM",
        "A63": "500 to < 1000 DM", "A64": ">= 1000 DM",
        "A65": "unknown / no savings account"},
    "employment_since": {
        "A71": "unemployed", "A72": "< 1 year", "A73": "1 to < 4 years",
        "A74": "4 to < 7 years", "A75": ">= 7 years"},
    "other_debtors": {
        "A101": "none", "A102": "co-applicant", "A103": "guarantor"},
    "property": {
        "A121": "real estate",
        "A122": "building society savings / life insurance",
        "A123": "car or other property", "A124": "unknown / no property"},
    "other_installment_plans": {
        "A141": "bank", "A142": "stores", "A143": "none"},
    "housing": {"A151": "rent", "A152": "own", "A153": "for free"},
    "job": {
        "A171": "unemployed / unskilled non-resident",
        "A172": "unskilled resident",
        "A173": "skilled employee / official",
        "A174": "management / self-employed / highly qualified"},
}
VALID_CATEGORIES = {k: list(v) for k, v in CATEGORY_LABELS.items()}

# -------------------------------------------------------- risk thresholds
MODEL_NAME = "random_forest"
MODEL_VERSION = "1.0.0"
DECISION_THRESHOLD = 0.50          # bad-credit probability -> "bad_credit"
# DEMONSTRATION thresholds on the bad-credit probability. Not validated
# lending cutoffs. Low: p < low_max, Medium: low_max <= p < medium_max,
# High: p >= medium_max.
RISK_THRESHOLDS = {"low_max": 0.30, "medium_max": 0.60}

DISCLAIMER = (
    "Decision-support output only. The probability is a model score trained "
    "on 1,000 historical German credit records, not a validated or "
    "guaranteed probability of default. Risk categories use demonstration "
    "thresholds, not validated lending cutoffs. The lender makes the final "
    "decision."
)

# ---------------------------------------------------------- counterfactual
# Financial attributes that a borrower could plausibly change.
# Everything else (credit history, purpose, employment, housing, property,
# job, residence, existing credits) is treated as fixed.
MUTABLE_FEATURES = [
    "duration_months", "credit_amount", "installment_rate",
    "savings_status", "checking_status",
    "other_installment_plans", "other_debtors",
]
MAX_CF_CHANGES = 2
# Order from worse to better; only moves "up" are suggested automatically.
ORDERED_IMPROVEMENT = {
    "savings_status": ["A61", "A62", "A63", "A64"],
    "checking_status": ["A11", "A12", "A13"],
}
