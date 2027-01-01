"""Evaluate both models on the same held-out test set, add 5-fold
cross-validation (more stable on 1,000 rows) and check the risk categories.

Run:  python -m src.evaluate
"""
import json

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score,
                             precision_score, recall_score, roc_auc_score,
                             roc_curve)
from sklearn.model_selection import StratifiedKFold, cross_validate

import config
from src.predict import risk_category

MODELS = {"Logistic Regression": config.LR_MODEL_PATH,
          "Random Forest": config.RF_MODEL_PATH}


def metrics_at_threshold(y_true, proba, threshold=config.DECISION_THRESHOLD):
    pred = (proba >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, pred, labels=[0, 1]).ravel()
    return {
        "accuracy": accuracy_score(y_true, pred),
        "precision_bad": precision_score(y_true, pred, zero_division=0),
        "recall_bad": recall_score(y_true, pred),
        "f1_bad": f1_score(y_true, pred),
        "roc_auc": roc_auc_score(y_true, proba),
        "tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp),
    }


def main():
    config.EVAL_DIR.mkdir(parents=True, exist_ok=True)
    test = pd.read_csv(config.TEST_PATH)
    X_test, y_test = test[config.FEATURE_COLUMNS], test[config.TARGET].to_numpy()
    full = pd.read_csv(config.PROCESSED_PATH)
    X_full, y_full = full[config.FEATURE_COLUMNS], full[config.TARGET]

    results, probas, cv_rows = {}, {}, []
    cv = StratifiedKFold(config.CV_FOLDS, shuffle=True,
                         random_state=config.RANDOM_STATE)
    for name, path in MODELS.items():
        pipe = joblib.load(path)
        probas[name] = pipe.predict_proba(X_test)[:, 1]
        results[name] = metrics_at_threshold(y_test, probas[name])

        cvres = cross_validate(
            pipe, X_full, y_full, cv=cv,
            scoring={"accuracy": "accuracy", "precision_bad": "precision",
                     "recall_bad": "recall", "f1_bad": "f1",
                     "roc_auc": "roc_auc"})
        row = {"model": name}
        for m in ["accuracy", "precision_bad", "recall_bad", "f1_bad", "roc_auc"]:
            vals = cvres[f"test_{m}"]
            row[f"cv_{m}_mean"], row[f"cv_{m}_std"] = vals.mean(), vals.std()
        cv_rows.append(row)

    # ---- comparison tables
    cols = ["accuracy", "precision_bad", "recall_bad", "f1_bad", "roc_auc"]
    test_table = pd.DataFrame(results).T[cols + ["tn", "fp", "fn", "tp"]]
    test_table.index.name = "model"
    test_table.round(4).to_csv(config.EVAL_DIR / "model_comparison_test.csv")
    cv_table = pd.DataFrame(cv_rows).set_index("model")
    cv_table.round(4).to_csv(config.EVAL_DIR / "model_comparison_cv.csv")
    (config.EVAL_DIR / "metrics.json").write_text(json.dumps(
        {"test_set": results,
         "cross_validation": cv_table.to_dict(orient="index"),
         "decision_threshold": config.DECISION_THRESHOLD}, indent=2))

    # ---- confusion matrices
    fig, axes = plt.subplots(1, 2, figsize=(10, 4.2))
    for ax, name in zip(axes, MODELS):
        r = results[name]
        cm = np.array([[r["tn"], r["fp"]], [r["fn"], r["tp"]]])
        sns.heatmap(cm, annot=True, fmt="d", cmap="Blues", cbar=False, ax=ax,
                    xticklabels=["Pred good", "Pred bad"],
                    yticklabels=["Actual good", "Actual bad"])
        ax.set_title(f"{name}\n(threshold {config.DECISION_THRESHOLD})")
    fig.tight_layout(); fig.savefig(config.EVAL_DIR / "confusion_matrices.png", dpi=130)
    plt.close(fig)

    # ---- ROC curves
    fig, ax = plt.subplots(figsize=(5.5, 5))
    for name, p in probas.items():
        fpr, tpr, _ = roc_curve(y_test, p)
        ax.plot(fpr, tpr, label=f"{name} (AUC {results[name]['roc_auc']:.3f})")
    ax.plot([0, 1], [0, 1], "k--", lw=1)
    ax.set_xlabel("False positive rate"); ax.set_ylabel("True positive rate (bad-credit recall)")
    ax.set_title("ROC curve, test set"); ax.legend(loc="lower right")
    fig.tight_layout(); fig.savefig(config.EVAL_DIR / "roc_curves.png", dpi=130)
    plt.close(fig)

    # ---- metric bar chart (bad-credit class)
    plot_df = test_table[["precision_bad", "recall_bad", "f1_bad", "roc_auc"]] \
        .reset_index().melt(id_vars="model", var_name="metric", value_name="score")
    fig, ax = plt.subplots(figsize=(8, 4.5))
    sns.barplot(data=plot_df, x="metric", y="score", hue="model", ax=ax)
    ax.set_ylim(0, 1); ax.set_title("Test-set comparison (bad credit = positive class)")
    fig.tight_layout(); fig.savefig(config.EVAL_DIR / "metric_comparison.png", dpi=130)
    plt.close(fig)

    # ---- do the Low / Medium / High categories behave sensibly? (RF)
    cat = pd.Series([risk_category(p) for p in probas["Random Forest"]])
    check = (pd.DataFrame({"risk_category": cat, "actual_bad": y_test})
             .groupby("risk_category")["actual_bad"].agg(["count", "mean"])
             .reindex(["Low", "Medium", "High"]).rename(
                 columns={"count": "n_test", "mean": "observed_bad_rate"}))
    check.round(3).to_csv(config.EVAL_DIR / "risk_category_check.csv")

    # ---- print report
    pd.set_option("display.width", 200)
    print("=== TEST SET (n=%d, bad = positive class, threshold %.2f) ===" %
          (len(y_test), config.DECISION_THRESHOLD))
    print(test_table.round(3).to_string())
    print("\n=== %d-FOLD CROSS-VALIDATION on all 1,000 rows (mean +/- std) ===" % config.CV_FOLDS)
    for name, row in cv_table.iterrows():
        print(name)
        for m in cols:
            print(f"   {m:14s} {row[f'cv_{m}_mean']:.3f} +/- {row[f'cv_{m}_std']:.3f}")
    print("\n=== RF risk categories on test set (demonstration thresholds %s) ===" %
          config.RISK_THRESHOLDS)
    print(check.round(3).to_string())
    print("\nSaved to", config.EVAL_DIR)


if __name__ == "__main__":
    main()
