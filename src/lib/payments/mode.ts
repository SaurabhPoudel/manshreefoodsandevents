/**
 * Test (sandbox) payment gateways confirm fake payments as "paid". On the live website that would let anyone
 * get food without paying, so test gateways are switched off in production unless ALLOW_TEST_PAYMENTS=true.
 */
const warned = new Set<string>();

export function testPaymentsBlocked(gateway: string) {
  if (process.env.NODE_ENV !== "production" || process.env.ALLOW_TEST_PAYMENTS === "true") return false;
  if (!warned.has(gateway)) {
    warned.add(gateway);
    console.warn(`[payments] ${gateway} is set to test mode, so it is hidden from customers. Add live keys, or set ALLOW_TEST_PAYMENTS=true while testing.`);
  }
  return true;
}
