import { describe, expect, it } from "vitest";
import { esewaDecode, esewaFormFields, esewaSign } from "./esewa";

const KEY = "8gBm/:&EnhH.1/q(";

describe("eSewa signatures", () => {
  it("signs the documented example message with HMAC-SHA256", () => {
    // Message and UAT key from eSewa's ePay v2 docs. The docs' printed sample signature does not
    // match its own inputs, so the expected value here was computed independently (Python hmac).
    const sig = esewaSign({ total_amount: "100", transaction_uuid: "11-201-13", product_code: "EPAYTEST" }, "total_amount,transaction_uuid,product_code", KEY);
    expect(sig).toBe("+jWFkfo8GeBSZ0iFw2O2QQ/hwHAjSPo7Tlbf/HWw50A=");
  });

  it("round-trips a signed response", () => {
    const resp = {
      transaction_code: "000AWEO",
      status: "COMPLETE",
      total_amount: "1000.0",
      transaction_uuid: "MS-1001-abc",
      product_code: "EPAYTEST",
      signed_field_names: "transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names",
    };
    const signature = esewaSign(resp, resp.signed_field_names, KEY);
    const data = Buffer.from(JSON.stringify({ ...resp, signature })).toString("base64");
    expect(esewaDecode(data, KEY)?.status).toBe("COMPLETE");
    const tampered = Buffer.from(JSON.stringify({ ...resp, total_amount: "1.0", signature })).toString("base64");
    expect(esewaDecode(tampered, KEY)).toBeNull();
  });

  it("builds a signed form", () => {
    process.env.ESEWA_SECRET_KEY = KEY;
    const f = esewaFormFields({ totalRupees: 450, transactionUuid: "MS-1001-x", successUrl: "https://a/s", failureUrl: "https://a/f" });
    expect(f.total_amount).toBe("450");
    expect(f.signature).toBe(esewaSign(f, f.signed_field_names, KEY));
  });
});
