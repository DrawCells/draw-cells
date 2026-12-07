import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import { getSessionUser } from "../../../lib/auth";
import { baseCandidates, isStorageKey, matchCatalogue } from "../../../src/Sprites/catalogue";

const PAGE_SIZE = 20;
const SEARCH_LIMIT = 200;
// Real keys split into two or three candidates; this only bounds the query.
const MAX_LOOKUP_CANDIDATES = 8;

// Maps a sprites row to the shape the sidebar expects (baseImageUrl camelCase).
// Image URLs themselves are resolved client-side via /api/storage (S3 presign).
function mapSprite(s: {
  id: string;
  name: string;
  tags: string[] | null;
  base_image_url: string;
  variants: string[] | null;
}) {
  return {
    id: s.id,
    name: s.name,
    tags: s.tags ?? [],
    baseImageUrl: s.base_image_url,
    variants: s.variants ?? [],
  };
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim();
  const image = searchParams.get("image")?.trim();

  // Lookup mode: the catalogue sprite (and variant) a placed image's storage
  // key came from, or null for an image that isn't from the catalogue.
  if (image) {
    if (!isStorageKey(image)) return NextResponse.json({ match: null });
    // base_image_url is stored without an extension, like the candidates.
    const candidates = baseCandidates(image).slice(0, MAX_LOOKUP_CANDIDATES);
    const { data, error } = await supabaseAdmin
      .from("sprites")
      .select("id, name, tags, base_image_url, variants")
      .in("base_image_url", candidates);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    const match = matchCatalogue(image, (data ?? []).map(mapSprite));
    return NextResponse.json({ match });
  }

  // Search mode: substring on name/tags, ranked name-first then tags (see the
  // search_sprites SQL function). Returns the full result set (capped).
  if (search) {
    const { data, error } = await supabaseAdmin.rpc("search_sprites", {
      search,
      result_limit: SEARCH_LIMIT,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ sprites: (data ?? []).map(mapSprite) });
  }

  // Pagination mode: stable order by (name, id) with offset/limit.
  const limit = Number(searchParams.get("limit")) || PAGE_SIZE;
  const offset = Number(searchParams.get("offset")) || 0;

  const { data, error } = await supabaseAdmin
    .from("sprites")
    .select("id, name, tags, base_image_url, variants")
    .order("name", { ascending: true })
    .order("id", { ascending: true })
    .range(offset, offset + limit - 1);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const sprites = (data ?? []).map(mapSprite);
  return NextResponse.json({ sprites, hasEnded: sprites.length < limit });
}
