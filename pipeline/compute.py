"""Step 2 of the pipeline: calculate every ratio, growth rate and valuation.

This is the only place in the project where financial maths happens. The AI
never calculates anything. Each formula in CLAUDE.md will become one small
function here, with a test in tests/test_compute.py.

Money is in Rs crore. Ratios are decimals (0.185 means 18.5%).
"""
