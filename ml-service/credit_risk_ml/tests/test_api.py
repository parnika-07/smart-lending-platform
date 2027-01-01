"""API tests using Flask's test client (no server needs to be running).

Run:  python tests/test_api.py        or      python -m pytest tests -q
"""
import copy
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import config  # noqa: E402
from app import create_app  # noqa: E402

# A borrower record taken from the dataset, model features only.
GOOD = {
    "checking_status": "A14", "duration_months": 12, "credit_history": "A34",
    "purpose": "A46", "credit_amount": 2096, "savings_status": "A61",
    "employment_since": "A74", "installment_rate": 2, "other_debtors": "A101",
    "residence_since": 3, "property": "A121", "other_installment_plans": "A143",
    "housing": "A152", "existing_credits": 1, "job": "A172",
}
RISKY = {
    "checking_status": "A11", "duration_months": 48, "credit_history": "A30",
    "purpose": "A42", "credit_amount": 7119, "savings_status": "A61",
    "employment_since": "A73", "installment_rate": 3, "other_debtors": "A101",
    "residence_since": 4, "property": "A124", "other_installment_plans": "A143",
    "housing": "A153", "existing_credits": 2, "job": "A173",
}
client = create_app().test_client()


def post(path, payload):
    return client.post(path, json=payload)


def test_health():
    r = client.get("/health")
    j = r.get_json()
    assert r.status_code == 200 and j["status"] == "ok"
    assert j["model_loaded"] and j["explainer_loaded"]
    assert j["model_version"] == config.MODEL_VERSION


def test_predict_valid():
    r = post("/predict-risk", {"features": GOOD, "reference_id": "L-1"})
    j = r.get_json()
    assert r.status_code == 200, j
    assert j["predicted_class"] in ("good_credit", "bad_credit")
    assert 0 <= j["bad_credit_probability"] <= 1
    assert j["risk_category"] in ("Low", "Medium", "High")
    assert j["reference_id"] == "L-1" and j["model_version"]


def test_risky_scores_higher_than_good():
    p_good = post("/predict-risk", {"features": GOOD}).get_json()["bad_credit_probability"]
    p_risky = post("/predict-risk", {"features": RISKY}).get_json()["bad_credit_probability"]
    assert p_risky > p_good


def test_extra_fields_are_ignored_and_reported():
    feats = {**GOOD, "age": 25, "monthly_income": 90000}
    j = post("/predict-risk", {"features": feats}).get_json()
    assert j["ignored_fields"] == ["age", "monthly_income"]
    base = post("/predict-risk", {"features": GOOD}).get_json()
    assert j["bad_credit_probability"] == base["bad_credit_probability"]


def test_missing_feature_is_422():
    feats = copy.deepcopy(GOOD); del feats["credit_amount"]
    r = post("/predict-risk", {"features": feats})
    assert r.status_code == 422
    assert r.get_json()["error"]["details"][0]["field"] == "credit_amount"


def test_invalid_category_and_range_are_422():
    r = post("/predict-risk", {"features": {**GOOD, "housing": "XXX", "duration_months": -5}})
    fields = {d["field"] for d in r.get_json()["error"]["details"]}
    assert r.status_code == 422 and fields == {"housing", "duration_months"}


def test_wrong_types_are_422():
    r = post("/predict-risk", {"features": {**GOOD, "credit_amount": "5000", "job": 3}})
    assert r.status_code == 422


def test_bad_json_and_media_type():
    r = client.post("/predict-risk", data="{not json", content_type="application/json")
    assert r.status_code == 400 and r.get_json()["error"]["code"] == "invalid_json"
    r = client.post("/predict-risk", data="x", content_type="text/plain")
    assert r.status_code == 415


def test_unknown_route_and_method():
    assert client.get("/nope").status_code == 404
    assert client.get("/predict-risk").status_code == 405


def test_explain_is_additive_and_consistent():
    j = post("/explain-risk", {"features": RISKY}).get_json()
    ex = j["explanation"]
    assert len(ex["contributions"]) == len(config.FEATURE_COLUMNS)
    assert abs(ex["reconstructed_probability"] - j["bad_credit_probability"]) < 1e-3
    assert all(c["shap_value"] > 0 for c in ex["top_risk_increasing_factors"])
    assert all(c["shap_value"] < 0 for c in ex["top_risk_decreasing_factors"])
    for c in ex["contributions"]:
        assert c["direction"] in ("increases_bad_credit_risk",
                                  "decreases_bad_credit_risk", "no_effect")
        assert c["feature_value"] == RISKY[c["feature"]]


def test_counterfactual_suggested():
    j = post("/counterfactual", {"features": RISKY}).get_json()
    assert j["counterfactual_found"] and "HYPOTHETICAL" in j["label"]
    assert j["probability_difference"] < 0
    changed = {c["feature"] for c in j["changes"]}
    assert 1 <= len(changed) <= 2 and changed <= set(config.MUTABLE_FEATURES)
    for f in config.FEATURE_COLUMNS:           # immutable features unchanged
        if f not in changed:
            assert j["hypothetical_features"][f] == RISKY[f]


def test_counterfactual_requested_changes():
    j = post("/counterfactual", {"features": RISKY,
                                 "changes": {"duration_months": 24}}).get_json()
    assert j["mode"] == "requested_changes"
    assert j["hypothetical_features"]["duration_months"] == 24
    assert j["probability_difference"] == round(
        j["new_prediction"]["bad_credit_probability"]
        - j["original_prediction"]["bad_credit_probability"], 4)


def test_counterfactual_rejects_immutable_and_too_many_changes():
    r = post("/counterfactual", {"features": RISKY, "changes": {"credit_history": "A32"}})
    assert r.status_code == 422
    r = post("/counterfactual", {"features": RISKY, "changes": {
        "duration_months": 24, "credit_amount": 3000, "installment_rate": 1}})
    assert r.status_code == 422
    r = post("/counterfactual", {"features": RISKY, "changes": {"savings_status": "A99"}})
    assert r.status_code == 422


if __name__ == "__main__":
    tests = [(n, f) for n, f in sorted(globals().items())
             if n.startswith("test_") and callable(f)]
    failed = 0
    for name, fn in tests:
        try:
            fn(); print(f"PASS  {name}")
        except Exception as exc:  # noqa: BLE001
            failed += 1; print(f"FAIL  {name}: {type(exc).__name__}: {exc}")
    print(f"\n{len(tests) - failed}/{len(tests)} tests passed")
    sys.exit(1 if failed else 0)
