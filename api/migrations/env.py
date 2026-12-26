from alembic import context
import os, sqlalchemy as sa

with sa.create_engine(
    os.getenv("DATABASE_URL", "sqlite:///shortlist.db")
).connect() as conn:
    context.configure(connection=conn)
    with context.begin_transaction():
        context.run_migrations()
