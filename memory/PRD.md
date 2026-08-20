# SplitBill – Product Requirements Document

## What is it
A Spanish-language, EUR-currency Expo mobile app to scan restaurant receipts with AI (Gemini 3 Flash), assign each dish to the person who ordered it (with support for shared dishes and duplicates split across diners), group people who pay together, and produce a per-person / per-group settlement.

## Core flow (5 sections in fixed order)
1. **Escanear** – Take a photo or pick from gallery; base64 image sent to backend → Gemini 3 Flash → structured JSON items.
2. **Revisar platos** – Edit items, add missing ones, split duplicates (qty > 1 splits one unit off as a separate row so it can be assigned to a different diner).
3. **Comensales** – Add diners; assign each item to one/many diners; per-item "Compartir con todos" button splits the dish equally among the whole group.
4. **Grupos** – Optional groups (couples, one paying for another); a diner can only belong to one group at a time.
5. **Resumen** – Per-payer breakdown (diner alone or group), items subtotal + equal share of tax & tip, share via native Share sheet, save to history.

## Tech
- **Frontend**: Expo (SDK 54), expo-router, expo-camera, expo-image-picker, expo-image-manipulator, expo-haptics. Native Share for sharing.
- **Backend**: FastAPI + MongoDB (motor). Endpoints all under `/api`.
- **AI**: `emergentintegrations` LlmChat with `gemini-3-flash-preview`, base64 image, strict JSON prompt, EMERGENT_LLM_KEY.
- **State**: React Context (`ReceiptContext`) holds the whole in-progress receipt across the linear stack.

## Endpoints
- `POST /api/scan` – { image_base64 } → { items, subtotal, tax, tip, total, currency, merchant }
- `POST /api/receipts` – create; `GET /api/receipts` list; `GET/PUT/DELETE /api/receipts/{id}`

## Tax / tip splitting
Split **equally** among active payers (diner-alone or group) that have at least one assigned item. Reflected in each payer card as `+ IVA/propina`.

## Design
- **Dark theme (Jun 2026)**: elegant dark palette for low-light restaurants. Tokens centralized in `frontend/src/theme.ts` (bg #101311, surface #1A1E1B, moss green primary #4E7A5E, terracotta accent #D89A6A, `primaryLight`/`onPrimaryMuted`/`*Soft` tokens for text/soft surfaces). StatusBar light in `_layout.tsx`, `userInterfaceStyle: "dark"` in app.json.
