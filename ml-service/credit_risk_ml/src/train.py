"""Train Logistic Regression (baseline) and Random Forest (primary) on the
same stratified split and save the complete fitted pipelines.

Run:  python -m src.train
"""
import json
from datetime import datetime, timezone

import joblib
import pandas as pd
import sklearn
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

import config
from src.preprocess import build_preprocessor

RF_PARAMS = dict(n_estimators=300, min_samples_leaf=3, max_features="sqrt",
                 class_weight="balanced_subsample", n_jobs=-1,
                 random_state=config.RANDOM_STATE)
LR_PARAMS = dict(C=1.0, class_weight="balanced", max_iter=2000,
                 random_state=config.RANDOM_STATE)


def build_pipelines():
    # Preprocessing is inside the pipeline, so it is fitted on training
    # data only (no leakage) and is reused unchanged at prediction time.
    logreg = Pipeline([("preprocess", build_preprocessor(scale_numeric=True)),
                       ("classifier", LogisticRegression(**LR_PARAMS))])
    forest = Pipeline([("preprocess", build_preprocessor(scale_numeric=False)),
                       ("classifier", RandomForestClassifier(**RF_PARAMS))])
    return logreg, forest


def main():
    df = pd.read_csv(config.PROCESSED_PATH)
    X, y = df[config.FEATURE_COLUMNS], df[config.TARGET]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=config.TEST_SIZE, stratify=y,
        random_state=config.RANDOM_STATE)
    train = X_train.assign(**{config.TARGET: y_train})
    test = X_test.assign(**{config.TARGET: y_test})
    train.to_csv(config.TRAIN_PATH, index=False)
    test.to_csv(config.TEST_PATH, index=False)

    logreg, forest = build_pipelines()
    logreg.fit(X_train, y_train)
    forest.fit(X_train, y_train)

    config.MODELS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(logreg, config.LR_MODEL_PATH)
    joblib.dump(forest, config.RF_MODEL_PATH)

    metadata = {
        "model_name": config.MODEL_NAME,
        "model_version": config.MODEL_VERSION,
        "trained_at_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "sklearn_version": sklearn.__version__,
        "random_state": config.RANDOM_STATE,
        "n_train": int(len(train)), "n_test": int(len(test)),
        "target": f"{config.TARGET} (1 = bad credit, 0 = good credit)",
        "features": config.FEATURE_COLUMNS,
        "numeric_features": config.NUMERIC_FEATURES,
        "categorical_features": config.CATEGORICAL_FEATURES,
        "excluded_sensitive": config.SENSITIVE_COLUMNS,
        "excluded_non_financial": config.NON_FINANCIAL_COLUMNS,
        "training_numeric_ranges": {
            c: [float(X_train[c].min()), float(X_train[c].max())]
            for c in config.NUMERIC_FEATURES},
        "rf_params": {k: v for k, v in RF_PARAMS.items() if k != "n_jobs"},
        "lr_params": LR_PARAMS,
    }
    config.METADATA_PATH.write_text(json.dumps(metadata, indent=2))

    print(f"Train rows: {len(train)} | Test rows: {len(test)}")
    print("Train bad rate: %.3f | Test bad rate: %.3f" % (y_train.mean(), y_test.mean()))
    print("Saved:", config.LR_MODEL_PATH.name, config.RF_MODEL_PATH.name,
          config.METADATA_PATH.name, "in", config.MODELS_DIR)


if __name__ == "__main__":
    main()
