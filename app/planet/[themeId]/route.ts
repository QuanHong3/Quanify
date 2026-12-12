import { getRepository } from "@/lib/data/space";

/**
 * A theme's own planet picture. Behind the owner lock like the rest of the
 * private side (see middleware). The URL carries the upload stamp, so the
 * browser can keep it for a long time.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ themeId: string }> }) {
  const { themeId } = await params;
  const dataUrl = await (await getRepository()).getThemeImage(themeId);
  const match = dataUrl?.match(/^data:(image\/(?:webp|jpeg|png));base64,(.+)$/);
  if (!match) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(match[2], "base64"), {
    headers: {
      "Content-Type": match[1],
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
