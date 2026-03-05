import argparse
import json

import pandas as pd

from app.training import build_adaptive_plan


def main():
    parser = argparse.ArgumentParser(description="Train/adapt on user workout logs and preview generated plan.")
    parser.add_argument("--input", required=True, help="Path to CSV log file")
    parser.add_argument("--week-start", required=True, help="ISO date, e.g. 2026-03-02")
    args = parser.parse_args()

    df = pd.read_csv(args.input)
    logs = df.to_dict(orient="records")

    result = build_adaptive_plan(logs, args.week_start)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
