"""SHAP explanations for the primary Random Forest model.

SHAP values are computed for the bad-credit class (class code 1), in
probability units: base_value + sum(contributions) = bad-credit probability.
One-hot encoded columns are summed back to the original 15 features so the
output is readable. SHAP describes how the model uses features, it does not
prove causation.

Run:  python -m src.explain      (creates plots and example explanations)
"""
import json
from functools import lru_cache

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import shap

import config
from src.predict import load_pipeline, prediction_from_probability, to_frame


# ------------------------------------------------------------ explainer
BACKGROUND_SIZE = 100


@lru_cache(maxsize=1)
def get_explainer():
    """TreeExplainer with a background sample of training borrowers, so the
    base value is the model's average bad-credit probability on training
    data and contributions are measured against the average borrower.
    (Without a background, the base value would be 0.5 because the forest
    is trained with balanced class weights.)"""
    pipe = load_pipeline()
    train = pd.read_csv(config.TRAIN_PATH)[config.FEATURE_COLUMNS]
    background = train.sample(BACKGROUND_SIZE, random_state=config.RANDOM_STATE)
    background_enc = pipe.named_steps["preprocess"].transform(background)
    return shap.TreeExplainer(
        pipe.named_steps["classifier"], data=background_enc,
        feature_perturbation="interventional", model_output="probability")


@lru_cache(maxsize=1)
def _column_owner():
    """For every encoded column, the original feature it came from."""
    names = list(load_pipeline().named_steps["preprocess"].get_feature_names_out())
    owners = []
    for name in names:
        if name in config.NUMERIC_FEATURES:
            owners.append(name)
        else:
            matches = [f for f in config.CATEGORICAL_FEATURES if name.startswith(f + "_")]
            owners.append(max(matches, key=len))
    return names, owners


def _bad_class_index():
    return list(load_pipeline().named_steps["classifier"].classes_).index(config.BAD_CODE)


def _shap_bad_class(X_encoded):
    """SHAP values for the bad-credit class, shape (n_rows, n_encoded_cols),
    and the expected (base) value for that class."""
    explainer = get_explainer()
    idx = _bad_class_index()
    values = explainer.shap_values(X_encoded, check_additivity=False)
    if isinstance(values, list):          # older SHAP: one array per class
        values = values[idx]
    elif np.ndim(values) == 3:            # newer SHAP: (rows, cols, classes)
        values = values[:, :, idx]
    base = np.atleast_1d(explainer.expected_value)
    base = float(base[idx] if len(base) > 1 else base[0])
    return np.asarray(values), base


def _group_by_feature(values):
    """Sum one-hot column contributions into one value per original feature."""
    _, owners = _column_owner()
    out = pd.DataFrame(values, columns=owners)
    return out.T.groupby(level=0).sum().T[config.FEATURE_COLUMNS]


def shap_by_feature(X):
    """Per-original-feature SHAP DataFrame for rows of X, plus base value."""
    enc = load_pipeline().named_steps["preprocess"].transform(X)
    values, base = _shap_bad_class(enc)
    return _group_by_feature(values), base, enc


# ------------------------------------------------- individual explanation
def _label(feature, value):
    if feature in config.CATEGORICAL_FEATURES:
        return config.CATEGORY_LABELS[feature][value]
    return str(value)


def explain_record(clean, top_n=3):
    """Explain one validated borrower record."""
    X = to_frame([clean])
    grouped, base, _ = shap_by_feature(X)
    contrib = grouped.iloc[0]
    prob = float(load_pipeline().predict_proba(X)[0, _bad_class_index()])

    rows = []
    for feature in contrib.index:
        v = float(contrib[feature])
        rows.append({
            "feature": feature,
            "feature_value": clean[feature],
            "feature_value_label": _label(feature, clean[feature]),
            "shap_value": round(v, 4),
            "direction": ("increases_bad_credit_risk" if v > 0
                          else "decreases_bad_credit_risk" if v < 0
                          else "no_effect"),
        })
    rows.sort(key=lambda r: abs(r["shap_value"]), reverse=True)
    increasing = [r for r in rows if r["shap_value"] > 0][:top_n]
    decreasing = sorted([r for r in rows if r["shap_value"] < 0],
                        key=lambda r: r["shap_value"])[:top_n]
    return {
        "prediction": prediction_from_probability(prob),
        "explanation": {
            "method": "SHAP TreeExplainer (interventional, 100-borrower training background) on the Random Forest",
            "explained_class": config.CLASS_LABELS[config.BAD_CODE],
            "units": "probability points of bad-credit probability",
            "base_value": round(base, 4),
            "sum_of_contributions": round(float(contrib.sum()), 4),
            "reconstructed_probability": round(base + float(contrib.sum()), 4),
            "contributions": rows,
            "top_risk_increasing_factors": increasing,
            "top_risk_decreasing_factors": decreasing,
            "note": ("Positive values push the bad-credit probability up, "
                     "negative values push it down, relative to the average "
                     "training borrower (base_value). SHAP explains the model's behaviour; it does "
                     "not prove causation."),
        },
    }


# ------------------------------------------------------------------ plots
def plot_individual(result, title, path):
    rows = sorted(result["explanation"]["contributions"],
                  key=lambda r: r["shap_value"])
    labels = [f'{r["feature"]} = {r["feature_value"]}' for r in rows]
    vals = [r["shap_value"] for r in rows]
    colors = ["#d62728" if v > 0 else "#1f77b4" for v in vals]
    fig, ax = plt.subplots(figsize=(8, 6))
    ax.barh(labels, vals, color=colors)
    ax.axvline(0, color="k", lw=0.8)
    p = result["prediction"]
    ax.set_title(f"{title}\nbad-credit probability {p['bad_credit_probability']:.2f} "
                 f"({p['risk_category']} risk); base value "
                 f"{result['explanation']['base_value']:.2f}", fontsize=10)
    ax.set_xlabel("SHAP contribution (red raises, blue lowers bad-credit risk)")
    fig.tight_layout(); fig.savefig(path, dpi=130); plt.close(fig)


def main():
    config.SHAP_DIR.mkdir(parents=True, exist_ok=True)
    test = pd.read_csv(config.TEST_PATH)
    X_test = test[config.FEATURE_COLUMNS]

    grouped, base, enc = shap_by_feature(X_test)

    # additivity check: base + sum(SHAP) must equal the model probability
    proba = load_pipeline().predict_proba(X_test)[:, _bad_class_index()]
    err = np.abs(base + grouped.sum(axis=1).to_numpy() - proba).max()
    print(f"Base value (expected bad-credit probability): {base:.4f}")
    print(f"Max additivity error (base + sum SHAP vs probability): {err:.2e}")

    # 1. global feature importance (original features)
    imp = grouped.abs().mean().sort_values(ascending=False)
    imp.rename("mean_abs_shap").to_csv(config.SHAP_DIR / "global_importance.csv")
    fig, ax = plt.subplots(figsize=(7.5, 5.5))
    imp[::-1].plot.barh(ax=ax, color="#4c72b0")
    ax.set_xlabel("Mean |SHAP value| (bad-credit probability points)")
    ax.set_title("Global feature importance (test set, bad-credit class)")
    fig.tight_layout(); fig.savefig(config.SHAP_DIR / "global_importance.png", dpi=130)
    plt.close(fig)

    # 2. SHAP summary (beeswarm) plot on encoded columns
    values, _ = _shap_bad_class(enc)
    plt.figure()
    shap.summary_plot(values, enc, max_display=15, show=False)
    plt.title("SHAP summary: effect on bad-credit probability")
    plt.tight_layout()
    plt.savefig(config.SHAP_DIR / "shap_summary_plot.png", dpi=130, bbox_inches="tight")
    plt.close("all")

    # 3. individual explanations for the highest- and lowest-risk test borrowers
    for tag, idx in [("high_risk", int(np.argmax(proba))), ("low_risk", int(np.argmin(proba)))]:
        record = X_test.iloc[idx].to_dict()
        clean = {k: (int(v) if k in config.INTEGER_FEATURES else
                     float(v) if k in config.NUMERIC_FEATURES else v)
                 for k, v in record.items()}
        result = explain_record(clean)
        (config.SHAP_DIR / f"individual_explanation_{tag}.json").write_text(
            json.dumps({"features": clean, **result}, indent=2))
        plot_individual(result, f"Individual explanation ({tag.replace('_', ' ')} test borrower)",
                        config.SHAP_DIR / f"individual_explanation_{tag}.png")

    print("\nTop features by mean |SHAP|:")
    print(imp.round(4).to_string())
    print("\nSaved plots and JSON to", config.SHAP_DIR)


if __name__ == "__main__":
    main()
