import { isOwner } from "@/lib/auth/owner";
import { getRepository } from "@/lib/data/space";

/**
 * A picture inside a file. The owner always sees it; a visitor only when the
 * file is shown to visitors, the same rule as the writing itself.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ docId: string; imageId: string }> }) {
  const { docId, imageId } = await params;
  const repo = (await getRepository());
  const image = await repo.getDocImage(imageId);
  if (!image || image.docId !== docId) return new Response("Not found", { status: 404 });
  if (!(await isOwner())) {
    const doc = await repo.getDoc(docId);
    if (!doc?.shared) return new Response("Not found", { status: 404 });
  }
  const match = image.dataUrl.match(/^data:(image\/(?:webp|jpeg|png|gif));base64,(.+)$/);
  if (!match) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(match[2], "base64"), {
    headers: {
      "Content-Type": match[1],
      // Private: a file can stop being shown to visitors at any time.
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
