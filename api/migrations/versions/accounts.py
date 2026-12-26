from alembic import op
import sqlalchemy as sa

revision = "0002"
down_revision = "0001"


def upgrade():
    # Everything saved so far belongs to the original single user, "owner".
    op.add_column(
        "records",
        sa.Column("owner", sa.String(100), nullable=False, server_default="owner"),
    )
    op.create_index("ix_records_owner", "records", ["owner"])
    op.execute("UPDATE records SET id = 'goal-owner' WHERE id = 'goal'")
    op.execute("UPDATE records SET id = 'google-owner', kind = 'google' WHERE id = 'google'")
    op.execute(
        "UPDATE records SET id = 'mail-owner-' || substr(id, 6) WHERE kind = 'inbox'"
    )


def downgrade():
    raise NotImplementedError("Restore a backup to go back to a single user")
