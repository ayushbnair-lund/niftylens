// Company list: GET /api/companies
//
// The search box on the home page will use this. It will read the companies
// table in the database. Status 501 means "not implemented".
export async function GET() {
  return Response.json(
    { error: "The company list is not built yet." },
    { status: 501 },
  );
}
