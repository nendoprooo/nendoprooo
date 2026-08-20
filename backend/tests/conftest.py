"""Shared fixtures for SplitBill backend tests."""
import os
import base64
import pytest
import requests
from pathlib import Path
from dotenv import load_dotenv

# Load frontend .env to get the external EXPO_PUBLIC_BACKEND_URL
load_dotenv(Path(__file__).resolve().parents[2] / "frontend" / ".env")

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")


@pytest.fixture(scope="session")
def base_url() -> str:
    return BASE_URL


@pytest.fixture(scope="session")
def api_client() -> requests.Session:
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def receipt_b64() -> str:
    """Base64-encoded synthetic but realistic Spanish restaurant receipt (JPEG)."""
    path = Path("/tmp/receipt.jpg")
    assert path.exists(), "Receipt JPEG not generated at /tmp/receipt.jpg"
    return base64.b64encode(path.read_bytes()).decode()
