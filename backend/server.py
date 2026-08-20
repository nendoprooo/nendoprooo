"""Bill splitter backend – receipt scanning with Gemini 3 Flash + CRUD for receipts."""
from fastapi import FastAPI, APIRouter, HTTPException
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import json
import logging
import re
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone

from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# ---------------------------------------------------------------------------
# Setup
# ---------------------------------------------------------------------------
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

app = FastAPI(title="SplitBill API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
)
logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------
class ScanRequest(BaseModel):
    image_base64: str  # raw base64 (no data: prefix)


class ScannedItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    quantity: int = 1
    unit_price: float = 0.0
    total_price: float = 0.0


class ScanResponse(BaseModel):
    items: List[ScannedItem]
    subtotal: float = 0.0
    tax: float = 0.0
    tip: float = 0.0
    total: float = 0.0
    currency: str = "EUR"
    merchant: Optional[str] = None


class Diner(BaseModel):
    id: str
    name: str
    color: str
    group_id: Optional[str] = None


class Group(BaseModel):
    id: str
    name: str
    diner_ids: List[str] = []


class ItemAssignment(BaseModel):
    """One item instance can be assigned to multiple diners (shared) or one."""
    id: str  # item id (unique per row after splitting duplicates)
    name: str
    quantity: int = 1
    unit_price: float = 0.0
    total_price: float = 0.0
    diner_ids: List[str] = []  # if empty -> unassigned; if >1 -> shared equally


class ReceiptCreate(BaseModel):
    title: Optional[str] = None
    merchant: Optional[str] = None
    currency: str = "EUR"
    items: List[ItemAssignment] = []
    diners: List[Diner] = []
    groups: List[Group] = []
    subtotal: float = 0.0
    tax: float = 0.0
    tip: float = 0.0
    total: float = 0.0


class Receipt(ReceiptCreate):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
SCAN_SYSTEM_PROMPT = (
    "Eres un experto en digitalizar tickets/recibos de restaurantes en España. "
    "Extrae la información del ticket que aparece en la imagen y devuelve un JSON estricto "
    "sin texto extra, sin comentarios, sin markdown. La moneda es EUR."
)

SCAN_USER_PROMPT = (
    "Analiza este recibo/ticket y extrae los platos consumidos. Devuelve SOLO un JSON válido con esta estructura exacta:\n"
    "{\n"
    '  "merchant": "nombre del restaurante o null",\n'
    '  "currency": "EUR",\n'
    '  "items": [\n'
    '     { "name": "nombre del plato", "quantity": 1, "unit_price": 0.00, "total_price": 0.00 }\n'
    "  ],\n"
    '  "subtotal": 0.00,\n'
    '  "tax": 0.00,\n'
    '  "tip": 0.00,\n'
    '  "total": 0.00\n'
    "}\n"
    "Reglas importantes:\n"
    "- Si un ítem aparece con cantidad > 1 (por ejemplo '2 x Coca-Cola 5.00'), pon quantity=2 y unit_price=2.50 (o el precio unitario correcto).\n"
    "- total_price debe ser quantity * unit_price.\n"
    "- Ignora líneas de descuento, subtotales y totales al calcular items.\n"
    "- subtotal, tax (IVA), tip y total son campos del ticket completo.\n"
    "- Si no encuentras un valor, usa 0.00.\n"
    "- Los precios son números decimales con punto (no coma).\n"
    "- NO envuelvas el JSON en markdown ni bloques de código. Solo el JSON puro."
)


def _extract_json(text: str) -> Dict[str, Any]:
    """Robustly pull JSON out of a model response (handles markdown fences)."""
    cleaned = text.strip()
    # Strip markdown fences if present
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    # Find outermost JSON object
    m = re.search(r"\{.*\}", cleaned, re.DOTALL)
    if not m:
        raise ValueError("No JSON found in model response")
    return json.loads(m.group(0))


async def _scan_with_gemini(image_base64: str) -> Dict[str, Any]:
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="EMERGENT_LLM_KEY no configurado")

    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=f"scan-{uuid.uuid4()}",
        system_message=SCAN_SYSTEM_PROMPT,
    ).with_model("gemini", "gemini-3-flash-preview")

    msg = UserMessage(
        text=SCAN_USER_PROMPT,
        file_contents=[ImageContent(image_base64=image_base64)],
    )
    resp = await chat.send_message(msg)
    if isinstance(resp, dict):
        text = resp.get("content") or resp.get("text") or json.dumps(resp)
    else:
        text = str(resp)
    logger.info(f"Gemini raw response: {text[:500]}")
    return _extract_json(text)


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@api_router.get("/")
async def root():
    return {"message": "SplitBill API", "status": "ok"}


@api_router.post("/scan", response_model=ScanResponse)
async def scan_receipt(payload: ScanRequest):
    """Send a base64 image to Gemini 3 Flash and extract items."""
    if not payload.image_base64 or len(payload.image_base64) < 100:
        raise HTTPException(status_code=400, detail="Imagen vacía o inválida")

    try:
        data = await _scan_with_gemini(payload.image_base64)
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Gemini scan failed")
        raise HTTPException(status_code=502, detail=f"Error al procesar el recibo: {e}")

    items_raw = data.get("items", []) or []
    items: List[ScannedItem] = []
    for it in items_raw:
        try:
            qty = int(it.get("quantity", 1) or 1)
            unit = float(it.get("unit_price", 0) or 0)
            total = float(it.get("total_price", unit * qty) or (unit * qty))
            items.append(
                ScannedItem(
                    name=str(it.get("name", "Ítem")).strip() or "Ítem",
                    quantity=max(1, qty),
                    unit_price=round(unit, 2),
                    total_price=round(total, 2),
                )
            )
        except Exception:
            continue

    return ScanResponse(
        items=items,
        subtotal=round(float(data.get("subtotal", 0) or 0), 2),
        tax=round(float(data.get("tax", 0) or 0), 2),
        tip=round(float(data.get("tip", 0) or 0), 2),
        total=round(float(data.get("total", 0) or 0), 2),
        currency=str(data.get("currency", "EUR") or "EUR"),
        merchant=data.get("merchant"),
    )


@api_router.post("/receipts", response_model=Receipt)
async def create_receipt(payload: ReceiptCreate):
    receipt = Receipt(**payload.dict())
    await db.receipts.insert_one(receipt.dict())
    return receipt


@api_router.get("/receipts", response_model=List[Receipt])
async def list_receipts():
    docs = await db.receipts.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return [Receipt(**d) for d in docs]


@api_router.get("/receipts/{receipt_id}", response_model=Receipt)
async def get_receipt(receipt_id: str):
    doc = await db.receipts.find_one({"id": receipt_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Recibo no encontrado")
    return Receipt(**doc)


@api_router.put("/receipts/{receipt_id}", response_model=Receipt)
async def update_receipt(receipt_id: str, payload: ReceiptCreate):
    existing = await db.receipts.find_one({"id": receipt_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Recibo no encontrado")
    updated = {**existing, **payload.dict()}
    await db.receipts.update_one({"id": receipt_id}, {"$set": updated})
    return Receipt(**updated)


@api_router.delete("/receipts/{receipt_id}")
async def delete_receipt(receipt_id: str):
    res = await db.receipts.delete_one({"id": receipt_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Recibo no encontrado")
    return JSONResponse({"ok": True})


# ---------------------------------------------------------------------------
# Wire up
# ---------------------------------------------------------------------------
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
