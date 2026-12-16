import http from "k6/http";
import { check } from "k6";
import { SharedArray } from "k6/data";
import exec from 'k6/execution';
http.setResponseCallback(http.expectedStatuses(201, 202, 409));

//the 1000tokens your seed script wrote
const tokens = new SharedArray("tokens", () =>
  JSON.parse(open("./tokens.json")),
);
const BASE = __ENV.BASE_URL || "http://localhost:4000";
const SALE_ID = __ENV.SALE_ID || "1";

export const options = {
    scenarios: {
    rush: {
      executor: 'shared-iterations',
      vus: 200,            // 200 buyers at the same time
      iterations: 1000,    // 1,000 buy attempts in total
      maxDuration: '60s',
    },
  },
  summaryTrendStats: ["avg", "p(50)", "p(95)", "p(99)", "max"],
};

export default function () {
    const token = tokens[exec.scenario.iterationInTest % tokens.length]; // each virtual user gets its own token
  const res = http.post(`${BASE}/api/v1/sales/${SALE_ID}/buy`, null, {
    headers: { Authorization: `Bearer ${token}` },
  });
  check(res, {
    "bought (201/202)": (r) => r.status === 201 || r.status === 202,
    "sold out (409)": (r) => r.status === 409,
  });
}

