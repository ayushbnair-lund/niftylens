// Agent endpoint: POST /api/agent
//
// The website will send a ticker and a question here. This file will then:
//   1. check the daily limit (10 runs per IP address)
//   2. run the model in lib/model.ts with the tools in lib/tools.ts, for at most 8 steps
//   3. stream each step back to the page as it happens
//   4. save the run in the agent_runs table
//
// Until that is built, it says so. Status 501 means "not implemented".
export async function POST() {
  return Response.json({ error: "The agent is not built yet." }, { status: 501 });
}
