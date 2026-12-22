"""Step 3 of the pipeline: save the results in the Postgres database (Neon).

Will write to the tables listed in CLAUDE.md. The database address comes from
the DATABASE_URL environment variable, never from the code.
"""
