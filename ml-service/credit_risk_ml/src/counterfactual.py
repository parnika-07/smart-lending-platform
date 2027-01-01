"""Simple hypothetical ("what if") counterfactuals.

Only the financial attributes in config.MUTABLE_FEATURES may change, at most
two at a time. Historical facts (credit history, employment, purpose, ...)
are never changed. No optimisation library: we enumerate a small set of
feasible changes and re-score them with the trained model.

Run:  python -m src.counterfactual      (demo on a test borrower)
"""
import itertools

import pandas as pd

import config
from src.predict import (ValidationError, predict_proba_batch,
                         prediction_from_probability, to_frame,
                         validate_features)

LABEL = ("HYPOTHETICAL: this is a what-if scenario computed with the model, "
         "not advice, a recommendation or a guaranteed outcome.")


def _candidate_values(clean):
    """Feasible improving values per mutable feature (auto mode)."""
    cand = {}
    lo_d = config.NUMERIC_LIMITS["duration_months"][0]
    for frac in (0.75, 0.5):
        v = max(lo_d, round(clean["duration_months"] * frac))
        if v < clean["duration_months"]:
            cand.setdefault("duration_months", []).append(int(v))
    for frac in (0.75, 0.5):
        v = round(clean["credit_amount"] * frac)
        if v < clean["credit_amount"]:
            cand.setdefault("credit_amount", []).append(float(v))
    if clean["installment_rate"] > 1:
        cand["installment_rate"] = [clean["installment_rate"] - 1]
    for feat, order in config.ORDERED_IMPROVEMENT.items():
        if clean[feat] in order:
            better = order[order.index(clean[feat]) + 1:]
            if better:
                cand[feat] = better
    if clean["other_installment_plans"] != "A143":
        cand["other_installment_plans"] = ["A143"]
    if clean["other_debtors"] == "A101":
        cand["other_debtors"] = ["A103"]
    return cand


def _scenarios_from(cand, max_changes):
    """All combinations of 1..max_changes different features."""
    out = []
    feats = list(cand)
    for k in range(1, max_changes + 1):
        for combo in itertools.combinations(feats, k):
            for values in itertools.product(*(cand[f] for f in combo)):
                out.append(dict(zip(combo, values)))
    return out


def _build_result(clean, original, changes, new_prob):
    hypothetical = {**clean, **changes}
    new_pred = prediction_from_probability(new_prob)
    return {
        "changes": [{"feature": f, "original_value": clean[f],
                     "hypothetical_value": v} for f, v in changes.items()],
        "hypothetical_features": hypothetical,
        "new_prediction": new_pred,
        "probability_difference": round(
            new_pred["bad_credit_probability"] - original["bad_credit_probability"], 4),
        "risk_category_changed": new_pred["risk_category"] != original["risk_category"],
    }


def counterfactual(raw_features, changes=None, max_changes=config.MAX_CF_CHANGES,
                   n_alternatives=3):
    """Compute a hypothetical scenario.

    changes=None : suggest up to `n_alternatives` feasible scenarios that
                   lower the bad-credit probability (best first).
    changes={..} : evaluate exactly the requested what-if (1-2 mutable
                   features), which may raise or lower the probability.
    """
    clean, ignored, warnings = validate_features(raw_features)
    original = prediction_from_probability(
        predict_proba_batch(to_frame([clean]))[0])

    if changes is not None:
        errors = []
        if not isinstance(changes, dict) or not changes:
            raise ValidationError([{"field": "changes",
                                    "message": "must be a non-empty JSON object"}])
        if len(changes) > max_changes:
            errors.append({"field": "changes",
                           "message": f"at most {max_changes} features may change"})
        for f in changes:
            if f not in config.MUTABLE_FEATURES:
                errors.append({"field": f, "message": (
                    "cannot be changed in a counterfactual; allowed: "
                    f"{config.MUTABLE_FEATURES}")})
        if errors:
            raise ValidationError(errors)
        try:
            validate_features({**clean, **changes})   # new values must be valid
        except ValidationError as e:
            raise ValidationError([{"field": x["field"], "message": x["message"]}
                                   for x in e.errors if x["field"] in changes])
        changes = {f: (v if f in config.CATEGORICAL_FEATURES else
                       int(v) if f in config.INTEGER_FEATURES else float(v))
                   for f, v in changes.items()}
        if all(clean[f] == v for f, v in changes.items()):
            raise ValidationError([{"field": "changes",
                                    "message": "values are identical to the original"}])
        scenarios = [changes]
        mode = "requested_changes"
    else:
        scenarios = _scenarios_from(_candidate_values(clean), max_changes)
        mode = "suggested_changes"

    results = []
    if scenarios:
        probs = predict_proba_batch(to_frame([{**clean, **s} for s in scenarios]))
        results = [_build_result(clean, original, s, p)
                   for s, p in zip(scenarios, probs)]

    if mode == "suggested_changes":
        results = [r for r in results if r["probability_difference"] < 0]
        results.sort(key=lambda r: r["new_prediction"]["bad_credit_probability"])
        picked, used_sets = [], set()
        for r in results:       # best scenario for each distinct set of features
            key = frozenset(c["feature"] for c in r["changes"])
            if key not in used_sets:
                picked.append(r)
                used_sets.add(key)
            if len(picked) == n_alternatives:
                break
        results = picked

    response = {
        "label": LABEL,
        "mode": mode,
        "original_prediction": original,
        "counterfactual_found": bool(results),
        "ignored_fields": ignored,
        "input_warnings": warnings,
    }
    if results:
        response.update(results[0])
        response["alternatives"] = results[1:]
    else:
        response["message"] = ("No feasible change among the allowed financial "
                               "attributes lowered the bad-credit probability.")
    return response


if __name__ == "__main__":
    import json
    test = pd.read_csv(config.TEST_PATH)
    proba = predict_proba_batch(test[config.FEATURE_COLUMNS])
    row = test.iloc[int(proba.argmax())][config.FEATURE_COLUMNS].to_dict()
    row = {k: (int(v) if k in config.INTEGER_FEATURES else
               float(v) if k in config.NUMERIC_FEATURES else v) for k, v in row.items()}
    print(json.dumps(counterfactual(row), indent=2))
