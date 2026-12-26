from alembic import op
import sqlalchemy as sa

revision = "0001"
down_revision = None


def upgrade():
    op.create_table(
        "records",
        sa.Column("id", sa.String(100), primary_key=True),
        sa.Column("kind", sa.String(32), index=True, nullable=False),
        sa.Column("data", sa.JSON, nullable=False),
        sa.Column("blob", sa.LargeBinary),
        sa.Column("updated", sa.Float, nullable=False),
    )


def downgrade():
    op.drop_table("records")
