"""Runs the whole pipeline: fetch -> compute -> load.

Usage, from the project folder:
    python pipeline/run.py

Will also log each run (time, successes, failures) in the pipeline_runs table.
"""

import sys

if __name__ == "__main__":
    # Exit with an error so nobody mistakes this for a successful data refresh.
    sys.exit("The pipeline is not built yet.")
