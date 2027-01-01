# Credit Risk ML Module (Random Forest + SHAP + Flask)

Explainable credit-risk **decision-support** API for the smart-lending hackathon.
It trains on the real UCI Statlog German Credit data, predicts good/bad credit, returns a bad-credit probability
and a Low/Medium/High category, explains each prediction with SHAP, and offers simple hypothetical what-if scenarios.
**It never approves or rejects a loan. The lender decides.**

---

## 1. Run order

All commands run from the project root (`credit_risk_ml/`). Libraries are assumed to be installed (see `requirements.txt`).

```bash
python -m src.inspect_data      # 1. load and inspect the raw data
python -m src.eda               # 2. EDA charts   -> output/eda/
python -m src.preprocess        # 3. build the processed dataset -> data/processed/
python -m src.train             # 4. train LR + RF, save pipelines -> models/
python -m src.evaluate          # 5. metrics, comparison, plots   -> output/evaluation/
python -m src.explain           # 6. SHAP plots + example explanations -> output/shap/
python -m src.counterfactual    # 7. counterfactual demo (prints JSON)
python tests/test_api.py        # 8. API tests (no server needed)
python app.py                   # 9. start the API on http://127.0.0.1:5000
```

Training is deterministic (`random_state=42`). Re-running reproduces the metrics below exactly.
The saved `models/*.pkl` files were produced by scikit-learn 1.9.1;
if your scikit-learn version differs, run steps 3-6 again to regenerate them before starting the API.
`FLASK_HOST` / `FLASK_PORT` environment variables change the bind address (use `FLASK_HOST=0.0.0.0` so a teammate's machine can reach it).

---

## 2. What was built (and decisions you should know about)

| Item | Decision |
|---|---|
| Data | UCI Statlog German Credit, 1,000 rows, 20 features, 700 good / 300 bad. |
| Target | `bad_credit`: **1 = bad, 0 = good** (raw file: 1 = good, 2 = bad). "Probability of class 1" therefore means bad-credit probability everywhere. |
| Excluded (sensitive) | `personal_status_sex`, `age`, `foreign_worker` |
| Excluded (not financial) | `telephone`, `people_liable` |
| Model features (15) | numeric: `duration_months`, `credit_amount`, `installment_rate`, `residence_since`, `existing_credits`; categorical: `checking_status`, `credit_history`, `purpose`, `savings_status`, `employment_since`, `other_debtors`, `property`, `other_installment_plans`, `housing`, `job` |
| Preprocessing | One-hot encoding for categoricals inside the scikit-learn `Pipeline`/`ColumnTransformer` (fitted on training data only, so no leakage). Numeric scaling is applied for Logistic Regression only. |
| Split | Stratified 80/20 (800 train / 200 test), seed 42. Both models use the identical split. |
| Models | Logistic Regression (baseline, balanced class weights) and Random Forest (300 trees, `min_samples_leaf=3`, balanced class weights). No hyper-parameter tuning was done. |
| Primary model served by the API | Random Forest (as specified; it is also the model SHAP's `TreeExplainer` supports). |
| Class threshold | predicted class is `bad_credit` when probability >= 0.5 (configurable in `config.py`). |

**Data source note.** The sandbox used to build this project could not reach `archive.ics.uci.edu`, so the raw file in `data/raw/german.csv`
is a public GitHub mirror of the original `german.data`. I verified it matches the documented UCI statistics (1,000 rows, 21 columns, 700/300 classes,
no missing values, credit amount 250-18,424, duration 4-72). To use the official file, put `german.data` in `data/raw/`
(the loader prefers it) and re-run steps 3-6. Dataset licence: CC BY 4.0; citation: Hofmann, H. (1994), UCI Machine Learning Repository, doi:10.24432/C5NC77.

---

## 3. Evaluation (actual results, not estimates)

Bad credit is the positive class for precision, recall and F1.

### Held-out test set (200 rows, 60 of them bad credit)

| Model | Accuracy | Precision (bad) | Recall (bad) | F1 (bad) | ROC-AUC | TN / FP / FN / TP |
|---|---|---|---|---|---|---|
| Logistic Regression | 0.750 | 0.557 | 0.817 | 0.662 | 0.804 | 101 / 39 / 11 / 49 |
| Random Forest | 0.770 | 0.625 | 0.583 | 0.603 | 0.796 | 119 / 21 / 25 / 35 |

### 5-fold stratified cross-validation on all 1,000 rows (mean ± std across folds)

| Model | Accuracy | Precision (bad) | Recall (bad) | F1 (bad) | ROC-AUC |
|---|---|---|---|---|---|
| Logistic Regression | 0.710 ± 0.018 | 0.513 ± 0.022 | 0.710 ± 0.023 | 0.595 ± 0.020 | 0.780 ± 0.022 |
| Random Forest | 0.758 ± 0.015 | 0.597 ± 0.027 | 0.600 ± 0.021 | 0.598 ± 0.020 | 0.789 ± 0.026 |

Plots: `output/evaluation/confusion_matrices.png`, `roc_curves.png`, `metric_comparison.png`. Tables: `model_comparison_test.csv`, `model_comparison_cv.csv`, `metrics.json`.

### How to read this

* **Ability to find bad-credit cases.** On the test set the Random Forest catches 35 of 60 bad-credit borrowers (recall 0.58) and misses 25.
  Logistic Regression catches 49 of 60 (recall 0.82) but wrongly flags more good borrowers (39 vs 21 false alarms), so its precision is lower (0.56 vs 0.62).
  The Random Forest is therefore the more cautious-about-false-alarms model and Logistic Regression the more sensitive one. Neither is clearly better overall:
  ROC-AUC is about the same (0.804 vs 0.796 on the test set; 0.780 vs 0.789 in cross-validation), and in cross-validation the F1 scores are almost identical.
* **Recall of about 0.6 means roughly 4 in 10 bad-credit borrowers are not flagged at the 0.5 cut-off.** This is a real weakness. The original dataset documentation attaches a cost matrix in which approving a bad borrower is 5x worse than rejecting a good one; we did not apply it. A lender who cares more about missing bad borrowers should lower the threshold (in `config.py`) and accept more false alarms. That trade-off was not tuned here.
* **Why the Random Forest is still the primary model:** the project specification names it as primary, and SHAP's `TreeExplainer` is built for it. The evidence above does not show that it beats the baseline.

### Limitations of this evaluation

* Only 1,000 records (300 bad). The test set has just 60 bad-credit cases, so one borrower changes recall by about 1.7 percentage points. Cross-validation standard deviations are around 0.02, and differences of that size between the models are within noise.
* One random split plus one 5-fold run; no repeated cross-validation and no confidence intervals.
* The data is historical German credit data from the 1990s (amounts in Deutsche Mark). It may not represent current borrowers, any other country or the hackathon's synthetic applicants.
* The labels reflect past lending outcomes and can carry historical bias. Removing `age`, sex/personal status and foreign-worker status does not guarantee fairness, because other features can act as proxies.
* No external validation set, no calibration study and no tuning, so numbers can look different on new data.

---

## 4. Risk categories (demonstration thresholds)

Configured in `config.py`: **Low** if bad-credit probability < 0.3, **Medium** if < 0.6, **High** otherwise.
**These are demonstration thresholds, not validated lending cutoffs**, and they were chosen before looking at test results.

On the test set the categories do rank borrowers sensibly (observed share of bad-credit borrowers per category):

| Category | Test borrowers | Observed bad-credit rate |
|---|---|---|
| Low | 77 | 11.7% |
| Medium | 86 | 27.9% |
| High | 37 | 73.0% |

**The probability is a model score, not a calibrated probability of default.** The forest uses balanced class weights, which pushes scores above the real 30% bad rate
(the average score is about 0.38). `risk_score` in the API is simply the probability x 100 and is not a credit score.

---

## 5. SHAP explainability

* Explainer: `shap.TreeExplainer` on the Random Forest with a 100-borrower training background (interventional, probability output).
* Explained class: **bad credit** (class code 1). Positive SHAP value = pushes bad-credit probability **up**; negative = pushes it **down**.
* `base_value` is the average model score on the background borrowers (about 0.385). For every explanation, `base_value + sum of contributions = predicted probability` (verified: error below 1e-7 on all test rows).
* One-hot columns are summed back to the 15 original features, so each feature has a single contribution.
* SHAP describes how the **model** uses features. It does not prove causation.

Global importance (mean |SHAP|, test set): `checking_status`, `duration_months`, `savings_status`, `credit_history`, `other_installment_plans` are the five largest. `checking_status` dominates.

Files in `output/shap/`: `global_importance.png/.csv`, `shap_summary_plot.png`, `individual_explanation_high_risk.png/.json`, `individual_explanation_low_risk.png/.json`.

**Dataset quirks to be aware of when presenting.** The model learns patterns in the data, and some look counter-intuitive: `checking_status=A14` ("no checking account") has the *lowest* bad rate (12%) and
`credit_history=A34` ("critical account / other credits") a low bad rate (17%). These are properties of this historical dataset, not financial advice. A "what-if" that raises a savings or checking category lowers risk only because the model learned that pattern.

---

## 6. Counterfactuals (hypothetical what-ifs)

* Only these features may change: `duration_months`, `credit_amount`, `installment_rate`, `savings_status`, `checking_status`, `other_installment_plans`, `other_debtors`. Everything else (credit history, purpose, employment, property, housing, job, residence, existing credits) is treated as fixed.
* At most **2** features change per scenario, and all values must stay within valid categories and ranges.
* **Suggested mode** (no `changes` sent): the code tries a small set of feasible improvements (shorter duration, smaller amount, lower instalment rate, higher savings/checking category, no other instalment plans, adding a guarantor), re-scores each with the model and returns the best scenario plus up to two alternatives that use different feature sets.
* **Requested mode** (`changes` sent): evaluates exactly that what-if, which may raise or lower risk.
* Every response is labelled `HYPOTHETICAL`. It is a model what-if, not advice or a guaranteed outcome. No optimisation libraries are used.

---

## 7. API reference

Base URL: `http://127.0.0.1:5000`. All POST bodies are JSON (`Content-Type: application/json`). The model and explainer are loaded once at start-up; nothing is retrained at request time.

### Input: `features` (exactly these 15 keys, all required)

| Field | Type | Valid values |
|---|---|---|
| `duration_months` | integer | 1-120 (training range 4-72) |
| `credit_amount` | number | 1-1,000,000 (training range 250-18,424; **Deutsche Mark** in the source data) |
| `installment_rate` | integer | 1-4 (% of disposable income band in the dataset) |
| `residence_since` | integer | 1-4 |
| `existing_credits` | integer | 0-10 (training range 1-4) |
| `checking_status` | string | `A11` < 0 DM, `A12` 0-200 DM, `A13` >= 200 DM / salary assignment, `A14` no checking account |
| `credit_history` | string | `A30` no credits/all paid, `A31` all paid at this bank, `A32` existing paid duly, `A33` past delay, `A34` critical/other credits |
| `purpose` | string | `A40` car (new), `A41` car (used), `A42` furniture, `A43` radio/TV, `A44` appliances, `A45` repairs, `A46` education, `A48` retraining, `A49` business, `A410` others |
| `savings_status` | string | `A61` < 100, `A62` 100-500, `A63` 500-1000, `A64` >= 1000 DM, `A65` unknown/none |
| `employment_since` | string | `A71` unemployed, `A72` < 1 yr, `A73` 1-4 yrs, `A74` 4-7 yrs, `A75` >= 7 yrs |
| `other_debtors` | string | `A101` none, `A102` co-applicant, `A103` guarantor |
| `property` | string | `A121` real estate, `A122` savings agreement/life insurance, `A123` car/other, `A124` unknown/none |
| `other_installment_plans` | string | `A141` bank, `A142` stores, `A143` none |
| `housing` | string | `A151` rent, `A152` own, `A153` free |
| `job` | string | `A171` unemployed/unskilled non-resident, `A172` unskilled resident, `A173` skilled, `A174` management/highly qualified |

Extra fields (for example `age`, `monthly_income`, `borrower_name`) are **ignored and listed in `ignored_fields`**; they never reach the model.
Numeric values outside the training range are accepted but listed in `input_warnings`. An optional `reference_id` (string) is echoed back so your backend can match responses to loans.

### `GET /health`
Returns service and model status. HTTP 200 when ready, 503 if the model failed to load.
```json
{
  "status": "ok",
  "model_loaded": true,
  "explainer_loaded": true,
  "model_name": "random_forest",
  "model_version": "1.0.0",
  "n_features": 15,
  "risk_thresholds": {
    "low_max": 0.3,
    "medium_max": 0.6
  },
  "decision_threshold": 0.5,
  "trained_at_utc": "2026-12-18T07:35:09+00:00"
}
```

### `POST /predict-risk`
Request: `{"reference_id": "...", "features": {...15 features...}}`. Example request and the **actual** response from the running API:
```json
{
  "reference_id": "LOAN-1002",
  "features": {
    "checking_status": "A11",
    "duration_months": 48,
    "credit_history": "A30",
    "purpose": "A42",
    "credit_amount": 7119,
    "savings_status": "A61",
    "employment_since": "A73",
    "installment_rate": 3,
    "other_debtors": "A101",
    "residence_since": 4,
    "property": "A124",
    "other_installment_plans": "A143",
    "housing": "A153",
    "existing_credits": 2,
    "job": "A173"
  }
}
```
```json
{
  "predicted_class": "bad_credit",
  "predicted_class_code": 1,
  "bad_credit_probability": 0.8393,
  "risk_score": 83.9,
  "risk_category": "High",
  "reference_id": "LOAN-1002",
  "model_name": "random_forest",
  "model_version": "1.0.0",
  "ignored_fields": [],
  "input_warnings": [],
  "decision_threshold": 0.5,
  "risk_thresholds": {
    "low_max": 0.3,
    "medium_max": 0.6
  },
  "disclaimer": "Decision-support output only. The probability is a model score trained on 1,000 historical German credit records, not a validated or guaranteed probability of default. Risk categories use demonstration thresholds, not validated lending cutoffs. The lender makes the final decision."
}
```

| Response field | Meaning |
|---|---|
| `predicted_class` / `predicted_class_code` | `bad_credit` (1) if probability >= `decision_threshold`, else `good_credit` (0) |
| `bad_credit_probability` | model score for bad credit, 0-1 (not a calibrated default probability) |
| `risk_score` | probability x 100, for display only |
| `risk_category` | `Low` / `Medium` / `High` using the demonstration thresholds |
| `model_name`, `model_version` | which model produced the answer |

### `POST /explain-risk`
Request: same as `/predict-risk`, plus optional `top_n` (1-7, default 3). Response (the `contributions` list is shortened to 3 of its 15 entries here; the live API returns all 15, sorted by absolute size):
```json
{
  "predicted_class": "bad_credit",
  "predicted_class_code": 1,
  "bad_credit_probability": 0.8393,
  "risk_score": 83.9,
  "risk_category": "High",
  "reference_id": "LOAN-1002",
  "model_name": "random_forest",
  "model_version": "1.0.0",
  "ignored_fields": [],
  "input_warnings": [],
  "explanation": {
    "method": "SHAP TreeExplainer (interventional, 100-borrower training background) on the Random Forest",
    "explained_class": "bad_credit",
    "units": "probability points of bad-credit probability",
    "base_value": 0.3852,
    "sum_of_contributions": 0.454,
    "reconstructed_probability": 0.8393,
    "contributions": [
      {
        "feature": "checking_status",
        "feature_value": "A11",
        "feature_value_label": "< 0 DM",
        "shap_value": 0.1524,
        "direction": "increases_bad_credit_risk"
      },
      {
        "feature": "duration_months",
        "feature_value": 48,
        "feature_value_label": "48",
        "shap_value": 0.0823,
        "direction": "increases_bad_credit_risk"
      },
      {
        "feature": "credit_history",
        "feature_value": "A30",
        "feature_value_label": "no credits taken / all paid back duly",
        "shap_value": 0.0652,
        "direction": "increases_bad_credit_risk"
      }
    ],
    "top_risk_increasing_factors": [
      {
        "feature": "checking_status",
        "feature_value": "A11",
        "feature_value_label": "< 0 DM",
        "shap_value": 0.1524,
        "direction": "increases_bad_credit_risk"
      },
      {
        "feature": "duration_months",
        "feature_value": 48,
        "feature_value_label": "48",
        "shap_value": 0.0823,
        "direction": "increases_bad_credit_risk"
      },
      {
        "feature": "credit_history",
        "feature_value": "A30",
        "feature_value_label": "no credits taken / all paid back duly",
        "shap_value": 0.0652,
        "direction": "increases_bad_credit_risk"
      }
    ],
    "top_risk_decreasing_factors": [
      {
        "feature": "employment_since",
        "feature_value": "A73",
        "feature_value_label": "1 to < 4 years",
        "shap_value": -0.006,
        "direction": "decreases_bad_credit_risk"
      },
      {
        "feature": "other_installment_plans",
        "feature_value": "A143",
        "feature_value_label": "none",
        "shap_value": -0.0058,
        "direction": "decreases_bad_credit_risk"
      },
      {
        "feature": "purpose",
        "feature_value": "A42",
        "feature_value_label": "furniture/equipment",
        "shap_value": -0.0046,
        "direction": "decreases_bad_credit_risk"
      }
    ],
    "note": "Positive values push the bad-credit probability up, negative values push it down, relative to the average training borrower (base_value). SHAP explains the model's behaviour; it does not prove causation."
  },
  "disclaimer": "Decision-support output only. The probability is a model score trained on 1,000 historical German credit records, not a validated or guaranteed probability of default. Risk categories use demonstration thresholds, not validated lending cutoffs. The lender makes the final decision."
}
```

Each contribution has `feature`, `feature_value`, `feature_value_label` (readable meaning), `shap_value` and `direction` (`increases_bad_credit_risk` or `decreases_bad_credit_risk`).

### `POST /counterfactual`
Request: `features` plus optional `changes` (1-2 of the allowed features). Example requested what-if and its **actual** response:
```json
{
  "reference_id": "LOAN-1002",
  "features": {
    "checking_status": "A11",
    "duration_months": 48,
    "credit_history": "A30",
    "purpose": "A42",
    "credit_amount": 7119,
    "savings_status": "A61",
    "employment_since": "A73",
    "installment_rate": 3,
    "other_debtors": "A101",
    "residence_since": 4,
    "property": "A124",
    "other_installment_plans": "A143",
    "housing": "A153",
    "existing_credits": 2,
    "job": "A173"
  },
  "changes": {
    "duration_months": 24,
    "savings_status": "A62"
  }
}
```
```json
{
  "label": "HYPOTHETICAL: this is a what-if scenario computed with the model, not advice, a recommendation or a guaranteed outcome.",
  "mode": "requested_changes",
  "original_prediction": {
    "predicted_class": "bad_credit",
    "predicted_class_code": 1,
    "bad_credit_probability": 0.8393,
    "risk_score": 83.9,
    "risk_category": "High"
  },
  "counterfactual_found": true,
  "ignored_fields": [],
  "input_warnings": [],
  "changes": [
    {
      "feature": "duration_months",
      "original_value": 48,
      "hypothetical_value": 24
    },
    {
      "feature": "savings_status",
      "original_value": "A61",
      "hypothetical_value": "A62"
    }
  ],
  "hypothetical_features": {
    "duration_months": 24,
    "credit_amount": 7119.0,
    "installment_rate": 3,
    "residence_since": 4,
    "existing_credits": 2,
    "checking_status": "A11",
    "credit_history": "A30",
    "purpose": "A42",
    "savings_status": "A62",
    "employment_since": "A73",
    "other_debtors": "A101",
    "property": "A124",
    "other_installment_plans": "A143",
    "housing": "A153",
    "job": "A173"
  },
  "new_prediction": {
    "predicted_class": "bad_credit",
    "predicted_class_code": 1,
    "bad_credit_probability": 0.6926,
    "risk_score": 69.3,
    "risk_category": "High"
  },
  "probability_difference": -0.1467,
  "risk_category_changed": false,
  "alternatives": [],
  "reference_id": "LOAN-1002",
  "model_name": "random_forest",
  "model_version": "1.0.0",
  "disclaimer": "Decision-support output only. The probability is a model score trained on 1,000 historical German credit records, not a validated or guaranteed probability of default. Risk categories use demonstration thresholds, not validated lending cutoffs. The lender makes the final decision."
}
```

Without `changes`, the response has the same shape and also contains `alternatives` (a list of further scenarios with the same fields). If nothing helps, `counterfactual_found` is `false` and `message` explains.
`probability_difference` = new probability - original probability (negative means lower risk).

### Errors

| HTTP | `error.code` | When |
|---|---|---|
| 400 | `invalid_json` | body is not a JSON object |
| 415 | `unsupported_media_type` | `Content-Type` is not `application/json` |
| 404 / 405 | `not_found` / `method_not_allowed` | wrong path or method |
| 422 | `validation_error` | missing / invalid / out-of-range features, disallowed counterfactual changes |
| 503 | `model_unavailable` | model files missing or failed to load |
| 500 | `internal_error` | unexpected server error |

Actual validation error (HTTP 422):
```json
{
  "error": {
    "code": "validation_error",
    "message": "One or more inputs are invalid.",
    "details": [
      {
        "field": "duration_months",
        "message": "must be between 1 and 120"
      },
      {
        "field": "housing",
        "message": "must be one of ['A151', 'A152', 'A153']"
      }
    ]
  }
}
```

Actual counterfactual error (HTTP 422):
```json
{
  "error": {
    "code": "validation_error",
    "message": "One or more inputs are invalid.",
    "details": [
      {
        "field": "credit_history",
        "message": "cannot be changed in a counterfactual; allowed: ['duration_months', 'credit_amount', 'installment_rate', 'savings_status', 'checking_status', 'other_installment_plans', 'other_debtors']"
      }
    ]
  }
}
```

---

## 8. Postman

Import `postman_collection.json` (Postman: Import -> select the file). It contains ready requests for every endpoint plus three error cases, using the variable `base_url` (default `http://127.0.0.1:5000`).
Start the API first (`python app.py`). Real captured responses are in `output/api_samples/`.

---

## 9. Integration notes for the main backend

* The backend should call the ML API **server to server** and send only the 15 model features. Dashboard fields such as monthly income, employment details, repayment schedules, borrower names/IDs and transaction history are **not model inputs** and must not be presented as such. Send a `reference_id` if you need to correlate calls.
* **Mapping is the backend's job.** The model expects the dataset's coded values (`A11`, `A34`, ...). For example loan duration -> `duration_months`, loan amount -> `credit_amount`. Note that `credit_amount` in the training data is in 1990s Deutsche Mark (250 to 18,424); amounts in other currencies or magnitudes will trigger `input_warnings` and will not be meaningful. For the hackathon demo, agree with your team how demo borrowers are mapped to this range and present the result as a demonstration.
* What the backend may receive and show on the dashboard: `predicted_class`, `bad_credit_probability`, `risk_score`, `risk_category`, `model_version`, the SHAP `top_risk_increasing_factors` / `top_risk_decreasing_factors`, and hypothetical scenarios labelled as such.
* Suggestion (not implemented here): if results are anchored on-chain, store only a hash of the response and `model_version`, not raw borrower features.
* The lender's approve/reject decision stays a human decision. Keep the `disclaimer` text visible next to scores.
* There is no authentication or rate limiting. Run the API on a private network or behind your backend; do not expose it publicly.

---

## 10. Project structure

```
credit_risk_ml/
├── data/raw/german.csv                 raw data (UCI mirror; german.data also supported)
├── data/processed/                     processed dataset + train/test splits
├── models/                             random_forest_pipeline.pkl, logistic_regression_pipeline.pkl, model_metadata.json
├── src/
│   ├── inspect_data.py  eda.py  preprocess.py  train.py  evaluate.py
│   ├── explain.py  predict.py  counterfactual.py
├── output/eda  output/evaluation  output/shap  output/api_samples
├── tests/test_api.py                   13 API tests
├── app.py  config.py  requirements.txt  postman_collection.json  README.md
```
`config.py` holds every feature list, valid category, threshold and path so names stay consistent across files.

## 11. Honest limitations

* Small, old, single-country dataset; modest predictive power (ROC-AUC about 0.8); roughly 4 in 10 bad-credit borrowers are missed by the Random Forest at the default cut-off.
* Thresholds are demonstrations, probabilities are uncalibrated, and the model has not been audited for fairness or validated for real lending.
* SHAP and counterfactuals explain the model, not the real world; counterfactual scenarios are not advice.
* Tested here: the full pipeline runs end to end, 13 API tests pass, and all endpoints were called against a live server. Not tested: other Python or library versions, concurrent load, or deployment.
