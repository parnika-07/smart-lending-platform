"""Load the raw German Credit data, build the model dataset and define the
preprocessing used inside the scikit-learn pipelines.

Run:  python -m src.preprocess
"""
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler

import config


def load_raw() -> pd.DataFrame:
    """Read german.data (space separated) or german.csv (comma separated)."""
    for path in config.RAW_FILE_CANDIDATES:
        if path.exists():
            df = pd.read_csv(path, sep=r"[,\s]+", engine="python",
                             header=None, names=config.RAW_COLUMNS)
            return df
    raise FileNotFoundError(
        "Raw dataset not found. Place german.data in data/raw/ "
        "(https://archive.ics.uci.edu/dataset/144/statlog+german+credit).")


def build_model_dataset(raw: pd.DataFrame) -> pd.DataFrame:
    """Keep only model features and create the bad_credit target
    (raw 2 = bad -> 1, raw 1 = good -> 0). Sensitive columns are dropped."""
    data = raw[config.FEATURE_COLUMNS].copy()
    data[config.TARGET] = (raw[config.RAW_TARGET] == 2).astype(int)
    return data


def build_preprocessor(scale_numeric: bool) -> ColumnTransformer:
    """One-hot encode categoricals; optionally scale numerics (needed for
    Logistic Regression, not for Random Forest). Fitted only on training
    data because it lives inside the Pipeline."""
    numeric = StandardScaler() if scale_numeric else "passthrough"
    pre = ColumnTransformer(
        transformers=[
            ("num", numeric, config.NUMERIC_FEATURES),
            ("cat", OneHotEncoder(handle_unknown="ignore",
                                  sparse_output=False),
             config.CATEGORICAL_FEATURES),
        ],
        verbose_feature_names_out=False,
    )
    pre.set_output(transform="pandas")
    return pre


def main():
    raw = load_raw()
    assert raw.shape == (1000, 21), f"Unexpected raw shape {raw.shape}"
    assert raw.isnull().sum().sum() == 0, "Unexpected missing values"
    for col, valid in config.VALID_CATEGORIES.items():
        unknown = set(raw[col]) - set(valid)
        assert not unknown, f"{col}: codes not in config: {unknown}"

    data = build_model_dataset(raw)
    config.PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    data.to_csv(config.PROCESSED_PATH, index=False)

    print("Dropped sensitive columns :", config.SENSITIVE_COLUMNS)
    print("Dropped non-financial cols:", config.NON_FINANCIAL_COLUMNS)
    print("Model features            :", len(config.FEATURE_COLUMNS))
    print("Processed shape           :", data.shape)
    print("bad_credit counts (1=bad) :", data[config.TARGET].value_counts()
          .sort_index().to_dict())
    print("Saved ->", config.PROCESSED_PATH)


if __name__ == "__main__":
    main()
