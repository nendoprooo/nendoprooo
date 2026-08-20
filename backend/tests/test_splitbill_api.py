"""End-to-end backend API tests for SplitBill.

Covers:
- Health endpoint
- POST /api/scan (Gemini 3 Flash OCR) with a real JPEG receipt image
- POST /api/scan validation (empty/short image)
- Receipts CRUD (create, list, get, put, delete) with persistence checks
- No MongoDB _id leaks
"""
import time
import uuid
import pytest


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------
class TestHealth:
    def test_root_ok(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/")
        assert r.status_code == 200, r.text
        data = r.json()
        assert data.get("status") == "ok"


# ---------------------------------------------------------------------------
# Scan (Gemini)
# ---------------------------------------------------------------------------
class TestScan:
    def test_scan_rejects_empty_image(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/scan", json={"image_base64": ""})
        assert r.status_code == 400, r.text

    def test_scan_rejects_short_image(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/scan", json={"image_base64": "abcd" * 5})
        assert r.status_code == 400, r.text

    def test_scan_returns_structured_items(self, api_client, base_url, receipt_b64):
        # Gemini can take a few seconds
        r = api_client.post(
            f"{base_url}/api/scan",
            json={"image_base64": receipt_b64},
            timeout=90,
        )
        assert r.status_code == 200, f"status={r.status_code} body={r.text[:500]}"
        data = r.json()

        # Currency must be EUR
        assert data.get("currency") == "EUR", data

        # Required top-level keys
        for k in ("items", "subtotal", "tax", "tip", "total"):
            assert k in data, f"missing key {k}"

        # Items must be non-empty for a valid receipt image
        items = data["items"]
        assert isinstance(items, list) and len(items) > 0, f"items empty: {data}"

        # Each item must have the required fields with proper types
        for it in items:
            assert isinstance(it.get("name"), str) and it["name"].strip(), it
            assert isinstance(it.get("quantity"), int) and it["quantity"] >= 1, it
            assert isinstance(it.get("unit_price"), (int, float)), it
            assert isinstance(it.get("total_price"), (int, float)), it

        # Numeric totals must be non-negative floats
        for k in ("subtotal", "tax", "tip", "total"):
            assert isinstance(data[k], (int, float)) and data[k] >= 0, data

        # Merchant is optional -> may be None or str
        merch = data.get("merchant")
        assert merch is None or isinstance(merch, str)


# ---------------------------------------------------------------------------
# Receipts CRUD
# ---------------------------------------------------------------------------
def _sample_payload():
    d1 = str(uuid.uuid4())
    d2 = str(uuid.uuid4())
    item1 = str(uuid.uuid4())
    item2 = str(uuid.uuid4())
    return {
        "title": "TEST_Cena en La Plaza",
        "merchant": "TEST_Restaurante La Plaza",
        "currency": "EUR",
        "items": [
            {
                "id": item1,
                "name": "Paella",
                "quantity": 1,
                "unit_price": 14.0,
                "total_price": 14.0,
                "diner_ids": [d1],
            },
            {
                "id": item2,
                "name": "Cana",
                "quantity": 1,
                "unit_price": 3.5,
                "total_price": 3.5,
                "diner_ids": [d1, d2],
            },
        ],
        "diners": [
            {"id": d1, "name": "Ana", "color": "#ff0000"},
            {"id": d2, "name": "Luis", "color": "#00ff00"},
        ],
        "groups": [],
        "subtotal": 17.5,
        "tax": 1.75,
        "tip": 1.0,
        "total": 20.25,
    }


@pytest.fixture(scope="class")
def created_receipt(api_client, base_url):
    payload = _sample_payload()
    r = api_client.post(f"{base_url}/api/receipts", json=payload)
    assert r.status_code == 200, r.text
    data = r.json()
    yield data
    # teardown
    try:
        api_client.delete(f"{base_url}/api/receipts/{data['id']}")
    except Exception:
        pass


class TestReceiptsCRUD:
    def test_create_returns_full_object_no_underscore_id(self, created_receipt):
        d = created_receipt
        assert "id" in d and isinstance(d["id"], str) and len(d["id"]) > 0
        assert "created_at" in d and isinstance(d["created_at"], str)
        assert d["currency"] == "EUR"
        assert d["merchant"] == "TEST_Restaurante La Plaza"
        assert len(d["items"]) == 2
        assert len(d["diners"]) == 2
        assert "_id" not in d, "MongoDB _id leaked in POST response"

    def test_list_returns_created_receipt_sorted_desc(self, api_client, base_url, created_receipt):
        r = api_client.get(f"{base_url}/api/receipts")
        assert r.status_code == 200, r.text
        arr = r.json()
        assert isinstance(arr, list) and len(arr) >= 1

        # No _id leaks in any item
        for it in arr:
            assert "_id" not in it, "MongoDB _id leaked in list response"

        # Created receipt is present
        ids = [it["id"] for it in arr]
        assert created_receipt["id"] in ids

        # Sorted desc by created_at
        cats = [it["created_at"] for it in arr]
        assert cats == sorted(cats, reverse=True), "list not sorted desc by created_at"

    def test_get_by_id_returns_receipt(self, api_client, base_url, created_receipt):
        rid = created_receipt["id"]
        r = api_client.get(f"{base_url}/api/receipts/{rid}")
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["id"] == rid
        assert d["title"] == created_receipt["title"]
        assert "_id" not in d

    def test_get_missing_returns_404(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/receipts/{uuid.uuid4()}")
        assert r.status_code == 404

    def test_put_updates_fields_and_persists(self, api_client, base_url, created_receipt):
        rid = created_receipt["id"]
        updated = dict(created_receipt)
        # remove read-only fields to match ReceiptCreate schema
        updated.pop("id", None)
        updated.pop("created_at", None)
        updated["title"] = "TEST_updated_title"
        updated["tip"] = 5.0
        updated["total"] = 24.25

        r = api_client.put(f"{base_url}/api/receipts/{rid}", json=updated)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["title"] == "TEST_updated_title"
        assert d["tip"] == 5.0
        assert d["total"] == 24.25
        assert d["id"] == rid
        assert "_id" not in d

        # Verify persistence via GET
        r2 = api_client.get(f"{base_url}/api/receipts/{rid}")
        assert r2.status_code == 200
        d2 = r2.json()
        assert d2["title"] == "TEST_updated_title"
        assert d2["tip"] == 5.0

    def test_put_missing_returns_404(self, api_client, base_url):
        r = api_client.put(
            f"{base_url}/api/receipts/{uuid.uuid4()}", json=_sample_payload()
        )
        assert r.status_code == 404


class TestReceiptsDelete:
    """Separate class so we don't interfere with created_receipt fixture."""

    def test_delete_then_second_delete_404(self, api_client, base_url):
        # Create dedicated receipt
        payload = _sample_payload()
        payload["title"] = "TEST_to_be_deleted"
        r = api_client.post(f"{base_url}/api/receipts", json=payload)
        assert r.status_code == 200
        rid = r.json()["id"]

        # First delete OK
        r1 = api_client.delete(f"{base_url}/api/receipts/{rid}")
        assert r1.status_code == 200, r1.text
        assert r1.json().get("ok") is True

        # Verify GET now returns 404
        rg = api_client.get(f"{base_url}/api/receipts/{rid}")
        assert rg.status_code == 404

        # Second delete returns 404
        r2 = api_client.delete(f"{base_url}/api/receipts/{rid}")
        assert r2.status_code == 404
