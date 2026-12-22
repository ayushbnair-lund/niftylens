import { connection } from "next/server";
import { getCompanies } from "@/lib/companies";

// Company list for the search box: GET /api/companies
export async function GET() {
  await connection(); // read the database on each visit, not when the site is built
  return Response.json(await getCompanies());
}
