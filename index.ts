import * as fs from "fs";
import * as path from "path";
import { runScoutAgent } from "./scout";
import { loadCheckpoint, runFixerAgent, writeMorningReport, logStep, initDirs } from "./fixer";

const QUEUE_PATH = path.join(process.cwd(), "state", "queue.json");

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  initDirs();
  logStep("=== SonarGuard Night Crew STARTED ===");
  const cp = loadCheckpoint();
  let cycle = 0;

  while (true) {
    cycle++;
    try {
      // Re-run scout every 6 cycles (~30 min) or if queue empty
      if (cycle === 1 || cycle % 6 === 0) {
        await runScoutAgent();
      }
      const queue = fs.existsSync(QUEUE_PATH) ? JSON.parse(fs.readFileSync(QUEUE_PATH, "utf-8")) : [];
      await runFixerAgent(cp);
      writeMorningReport(cp, queue);
      logStep(`Heartbeat cycle #${cycle} complete. Fixed total: ${cp.totalFixed}. Next check in 5 minutes.`);
    } catch (err: any) {
      logStep(`Cycle error: ${err.message}`);
    }
    await sleep(5 * 60 * 1000);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
