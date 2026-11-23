// Free live check: a True Markets quote for one listing (no order is created). Usage: tsx scripts/spike-quote.ts <asset_id> [tm_user_id]
import { tm } from "../server/src/gateway/client.js";
const [assetId, onBehalfOf] = process.argv.slice(2);
const r = await tm("POST", "/v1/gateway/quotes", { body: { asset_id: assetId, qty: "10", qty_unit: "quote", side: "buy" }, onBehalfOf })
  .catch((e) => ({ error: e.code, status: e.status, tmRequestId: e.tmRequestId }));
console.log(JSON.stringify(r));
