import { getDb } from "@/lib/data/db";

// Searches the earnings calls and annual reports the pipeline has stored.

export type Excerpt = { title: string; page: number; url: string; text: string };

const EXCERPTS = 6;

// Each piece of text scores points for every search word it contains. Rare words
// count for more than common ones, repeats count a little, and long pieces get
// less credit (this is the standard "BM25" formula). Newer documents get a small
// boost, and at most two pieces come from the same page.
export async function searchDocuments(ticker: string, query: string) {
  const rows = await getDb()`
    with pieces as (
      select p.id, p.page, p.text, d.title, d.url, to_tsvector('english', p.text) as words,
             power(0.93, dense_rank() over (order by d.doc_date desc) - 1) as newness
      from document_pieces p join documents d on d.id = p.document_id
      where d.ticker = ${ticker}
    ),
    wanted as (select lexeme from unnest(to_tsvector('english', ${query}))),
    size as (select count(*) as pieces, avg(length(words)) as average from pieces),
    hits as (
      select p.id, w.lexeme, cardinality(w.positions) as times, length(p.words) as length
      from pieces p, unnest(p.words) w join wanted using (lexeme)
    ),
    rarity as (
      select lexeme, ln(1 + (max(size.pieces) - count(*) + 0.5) / (count(*) + 0.5)) as points
      from hits, size group by lexeme
    ),
    scores as (
      select id, sum(points * times * 2.2 / (times + 1.2 * (0.25 + 0.75 * length / average))) as score
      from hits join rarity using (lexeme), size group by id
    ),
    ranked as (
      select pieces.*, score * newness as total,
             row_number() over (partition by url, page order by score desc) as place
      from scores join pieces using (id)
    )
    select title, page, url, text from ranked
    where place <= 2 order by total desc limit ${EXCERPTS}`;
  return rows as Excerpt[];
}

export async function getDocuments(ticker: string) {
  const rows = await getDb()`
    select title, url, pages from documents
    where ticker = ${ticker} order by doc_date desc`;
  return rows as { title: string; url: string; pages: number }[];
}

// The pages a search_documents answer points to, for the timeline.
export function documentLinks(output: unknown) {
  const excerpts = (output as { excerpts?: { citation: string; url: string }[] })?.excerpts;
  if (!excerpts) return undefined;
  const links = excerpts.map((e) => ({ title: e.citation.replace("Source: ", ""), url: e.url }));
  return links.filter((link, i) => links.findIndex((other) => other.url === link.url) === i);
}
