import { makeWorkbook } from "@/lib/data/excel";

// The Excel file for one company: GET /api/export/TITAN.NS
export async function GET(_: Request, { params }: RouteContext<"/api/export/[ticker]">) {
  const ticker = decodeURIComponent((await params).ticker).toUpperCase();
  const file = await makeWorkbook(ticker);
  if (!file) return Response.json({ error: "That company isn't covered." }, { status: 404 });
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${ticker.replace(/[^A-Z0-9]/g, "-")}-niftylens.xlsx"`,
    },
  });
}
