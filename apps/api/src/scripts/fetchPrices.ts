// Manual trigger: fetch and persist current commodity prices.
// Run with: npm run prices:fetch  (from apps/api)
import { fetchCommodityPrices } from "../services/fetchCommodityPrices.js";
import { prisma } from "../db.js";

async function main() {
  const prices = await fetchCommodityPrices();
  console.log("Fetched commodity prices:");
  for (const p of prices) {
    const tag = p.simulated ? `SIMULATED (${p.source})` : `LIVE (${p.source})`;
    console.log(`  ${p.name.padEnd(18)} ${p.price} ${p.currency} ${p.unit} - ${tag}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
