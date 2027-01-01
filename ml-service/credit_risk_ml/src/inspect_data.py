"""Inspect the raw dataset (shape, types, missing values, target balance).

Run:  python -m src.inspect_data
"""
import pandas as pd

import config
from src.preprocess import load_raw

if __name__ == "__main__":
    pd.set_option("display.width", 200)
    df = load_raw()
    print("=== SHAPE ===\n", df.shape)
    print("\n=== FIRST 5 ROWS ===\n", df.head().to_string())
    print("\n=== DTYPES ===\n", df.dtypes.to_string())
    print("\n=== MISSING VALUES (total) ===\n", int(df.isnull().sum().sum()))
    print("\n=== DUPLICATE ROWS ===\n", int(df.duplicated().sum()))
    print("\n=== TARGET (raw: 1=good, 2=bad) ===")
    counts = df[config.RAW_TARGET].value_counts().sort_index()
    print(counts.to_string())
    print((counts / len(df) * 100).round(1).astype(str).add(" %").to_string())
    print("\n=== NUMERIC SUMMARY ===")
    print(df.select_dtypes("number").describe().round(2).to_string())
    print("\n=== CATEGORICAL VALUE COUNTS ===")
    for col in config.CATEGORICAL_FEATURES + config.SENSITIVE_COLUMNS[:1] + [
            "foreign_worker", "telephone"]:
        print(f"\n{col}:\n{df[col].value_counts().to_string()}")
