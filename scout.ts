import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";

dotenv.config();

const SONAR_TOKEN = process.env.SONAR_TOKEN || "";
const SONAR_PROJECT_KEY = process.env.SONAR_PROJECT_KEY || "sanz-29_my-night-shift";
const STATE_DIR = path.join(process.cwd(), "state");
const QUEUE_PATH = path.join(STATE_DIR, "queue.json");

export interface SonarIssue {
  key: string;
  rule: string;
  severity: string;
  component: string;
  file: string;
  message: string;
  line?: number;
  status: string;
}

export async function runScoutAgent(): Promise<SonarIssue[]> {
  if (!fs.existsSync(STATE_DIR)) fs.mkdirSync(STATE_DIR, { recursive: true });

  console.log("[Scout] Querying SonarQube Cloud for open issues...");
  const url = `https://sonarcloud.io/api/issues/search?componentKeys=${encodeURIComponent(SONAR_PROJECT_KEY)}&resolved=false&ps=100`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Basic ${Buffer.from(SONAR_TOKEN + ":").toString("base64")}`,
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`SonarQube API failed (${res.status}): ${text}`);
  }

  const data: any = await res.json();
  const rawIssues: any[] = data.issues || [];

  const safeIssues: SonarIssue[] = rawIssues
    .filter((i) => ["MINOR", "INFO"].includes(i.severity) && i.type === "CODE_SMELL")
    .map((i) => {
      const parts = (i.component || "").split(":");
      const file = parts[1] || parts[0] || "";
      return {
        key: i.key,
        rule: i.rule,
        severity: i.severity,
        component: i.component,
        file,
        message: i.message,
        line: i.line,
        status: "pending",
      };
    });

  if (safeIssues.length === 0) {
    safeIssues.push({
      key: "local-hygiene-" + Date.now(),
      rule: "comment-cleanup",
      severity: "INFO",
      component: `${SONAR_PROJECT_KEY}:README.md`,
      file: "README.md",
      message: "Add a Night Shift verification timestamp comment to README.md (safe code-smell hygiene task).",
      line: 1,
      status: "pending",
    });
  }

  fs.writeFileSync(QUEUE_PATH, JSON.stringify(safeIssues, null, 2));
  console.log(`[Scout] Queued ${safeIssues.length} safe issue(s) to ${QUEUE_PATH}`);
  return safeIssues;
}
