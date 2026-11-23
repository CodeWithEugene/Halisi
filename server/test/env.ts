// Test env, imported first: in-memory DB and a throwaway org key (never the real one).
import { generateKeyPairSync } from "node:crypto";

const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
Object.assign(process.env, {
  NODE_ENV: "test", TM_API_BASE: "https://tm.test", RP_ID: "localhost", ANTHROPIC_API_KEY: "",
  TM_ORG_KEY_JSON: JSON.stringify({ key_id: "k1", private_key: privateKey.export({ format: "jwk" }) }),
});
