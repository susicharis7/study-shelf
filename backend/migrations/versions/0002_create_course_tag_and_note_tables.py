"""create course tag and note tables"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "courses",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("name ~ '\\S'", name=op.f("ck_courses_name_not_blank")),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name=op.f("fk_courses_user_id"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_courses")),
        sa.UniqueConstraint("id", "user_id", name=op.f("uq_courses_id_user_id")),
    )
    op.create_index(
        "uq_courses_user_id_name",
        "courses",
        ["user_id", sa.literal_column("lower(name)")],
        unique=True,
    )
    op.create_table(
        "tags",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=50), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("name ~ '\\S'", name=op.f("ck_tags_name_not_blank")),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name=op.f("fk_tags_user_id"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_tags")),
        sa.UniqueConstraint("id", "user_id", name=op.f("uq_tags_id_user_id")),
    )
    op.create_index(
        "uq_tags_user_id_name", "tags", ["user_id", sa.literal_column("lower(name)")], unique=True
    )
    op.create_table(
        "notes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("course_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=20), server_default="to_study", nullable=False),
        sa.Column("review_due_date", sa.Date(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('to_study', 'in_progress', 'done')", name=op.f("ck_notes_status_allowed")
        ),
        sa.CheckConstraint("title ~ '\\S'", name=op.f("ck_notes_title_not_blank")),
        sa.CheckConstraint("char_length(body) <= 50000", name=op.f("ck_notes_body_length")),
        sa.ForeignKeyConstraint(
            ["course_id", "user_id"],
            ["courses.id", "courses.user_id"],
            name=op.f("fk_notes_course_id_user_id"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_notes")),
        sa.UniqueConstraint("id", "user_id", name=op.f("uq_notes_id_user_id")),
    )
    op.create_index(
        op.f("ix_notes_user_id_course_id"), "notes", ["user_id", "course_id"], unique=False
    )
    op.create_table(
        "note_tags",
        sa.Column("note_id", sa.Integer(), nullable=False),
        sa.Column("tag_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(
            ["note_id", "user_id"],
            ["notes.id", "notes.user_id"],
            name=op.f("fk_note_tags_note_id_user_id"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tag_id", "user_id"],
            ["tags.id", "tags.user_id"],
            name=op.f("fk_note_tags_tag_id_user_id"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("note_id", "tag_id", name=op.f("pk_note_tags")),
    )
    op.create_index(
        op.f("ix_note_tags_tag_id_user_id"), "note_tags", ["tag_id", "user_id"], unique=False
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_note_tags_tag_id_user_id"), table_name="note_tags")
    op.drop_table("note_tags")
    op.drop_index(op.f("ix_notes_user_id_course_id"), table_name="notes")
    op.drop_table("notes")
    op.drop_index("uq_tags_user_id_name", table_name="tags")
    op.drop_table("tags")
    op.drop_index("uq_courses_user_id_name", table_name="courses")
    op.drop_table("courses")
