

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker
from backend.app.core.config import DATABASE_URL

# Connect args needed for SQLite multithreading support in FastAPI
connect_args = {"check_same_thread": False} if "sqlite" in DATABASE_URL else {}

engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    echo=False
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    from backend.app.models import dataset, chat_history  # ensure models are registered
    Base.metadata.create_all(bind=engine)
    # Ensure new columns added in later versions exist without losing data.
    with engine.begin() as conn:
        try:
            inspector = inspect(conn)
            if "datasets" in inspector.get_table_names():
                existing_cols = [c["name"] for c in inspector.get_columns("datasets")]
                if "validation_report_json" not in existing_cols:
                    conn.execute(text("ALTER TABLE datasets ADD COLUMN validation_report_json TEXT DEFAULT '{}'"))

            if "chat_messages" in inspector.get_table_names():
                chat_cols = [c["name"] for c in inspector.get_columns("chat_messages")]
                if "user_id" not in chat_cols:
                    conn.execute(text("ALTER TABLE chat_messages ADD COLUMN user_id VARCHAR(100) DEFAULT 'default_user'"))
                if "conversation_id" not in chat_cols:
                    conn.execute(text("ALTER TABLE chat_messages ADD COLUMN conversation_id VARCHAR(100) DEFAULT 'default'"))
        except Exception as e:
            print(f"[RetailIQ DB Init Warning]: {e}")

