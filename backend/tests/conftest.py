import os
import tempfile

import pytest
from fastapi.testclient import TestClient

# Configure isolated temporary SQLite database before importing app modules
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["APP_ENV"] = "development"
os.environ["SECRET_KEY"] = "test-secret-key-at-least-32-characters-long"
os.environ["DEMO_MODE_ALLOWED"] = "true"

from app.main import app  # noqa: E402
from app.database import Base, engine  # noqa: E402
from app.main import _seed_reference_tables  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    _seed_reference_tables()
    yield
    Base.metadata.drop_all(bind=engine)
    try:
        os.unlink(_tmp_db.name)
    except OSError:
        pass


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c
