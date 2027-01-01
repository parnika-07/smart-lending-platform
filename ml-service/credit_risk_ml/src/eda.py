"""Exploratory data analysis on the processed dataset. Saves charts to
output/eda/.

Run:  python -m src.eda
"""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
import seaborn as sns

import config


def main():
    config.EDA_DIR.mkdir(parents=True, exist_ok=True)
    df = pd.read_csv(config.PROCESSED_PATH)
    sns.set_theme(style="whitegrid")

    # 1. Target balance
    fig, ax = plt.subplots(figsize=(4.5, 4))
    counts = df[config.TARGET].map(config.CLASS_LABELS).value_counts()
    sns.barplot(x=counts.index, y=counts.values, ax=ax)
    for i, v in enumerate(counts.values):
        ax.text(i, v + 5, str(v), ha="center")
    ax.set_title("Target distribution"); ax.set_xlabel(""); ax.set_ylabel("Count")
    fig.tight_layout(); fig.savefig(config.EDA_DIR / "target_distribution.png", dpi=130)
    plt.close(fig)

    # 2. Numeric features by class
    fig, axes = plt.subplots(2, 3, figsize=(13, 7))
    for ax, col in zip(axes.ravel(), config.NUMERIC_FEATURES):
        sns.histplot(data=df, x=col, hue=df[config.TARGET].map(config.CLASS_LABELS),
                     bins=20, stat="density", common_norm=False,
                     element="step", ax=ax)
        ax.set_title(col)
    axes.ravel()[-1].axis("off")
    fig.tight_layout(); fig.savefig(config.EDA_DIR / "numeric_by_class.png", dpi=130)
    plt.close(fig)

    # 3. Bad-credit rate per category, for every categorical feature
    fig, axes = plt.subplots(5, 2, figsize=(13, 20))
    for ax, col in zip(axes.ravel(), config.CATEGORICAL_FEATURES):
        rate = df.groupby(col)[config.TARGET].mean().sort_index()
        sns.barplot(x=rate.index, y=rate.values, ax=ax)
        ax.axhline(df[config.TARGET].mean(), color="red", ls="--", lw=1)
        ax.set_title(f"Bad-credit rate by {col} (red = overall {df[config.TARGET].mean():.0%})")
        ax.set_xlabel(""); ax.set_ylabel("bad rate"); ax.set_ylim(0, 1)
    fig.tight_layout(); fig.savefig(config.EDA_DIR / "bad_rate_by_category.png", dpi=110)
    plt.close(fig)

    # 4. Correlation of numeric features with the target
    fig, ax = plt.subplots(figsize=(6.5, 5))
    corr = df[config.NUMERIC_FEATURES + [config.TARGET]].corr()
    sns.heatmap(corr, annot=True, fmt=".2f", cmap="coolwarm", center=0, ax=ax)
    ax.set_title("Correlation (numeric features and bad_credit)")
    fig.tight_layout(); fig.savefig(config.EDA_DIR / "numeric_correlation.png", dpi=130)
    plt.close(fig)

    df.describe().round(2).to_csv(config.EDA_DIR / "numeric_summary.csv")
    print("EDA charts saved to", config.EDA_DIR)
    print("Numeric correlation with bad_credit:")
    print(corr[config.TARGET].drop(config.TARGET).round(3).to_string())
    print("\nBad-credit rate for selected categories:")
    for col, code in [("checking_status", "A11"), ("checking_status", "A14"),
                      ("credit_history", "A34"), ("savings_status", "A61")]:
        sub = df[df[col] == code][config.TARGET]
        print(f"  {col}={code}: n={len(sub)}, bad rate={sub.mean():.2f}")


if __name__ == "__main__":
    main()
