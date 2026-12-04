import { isAdmin } from "@/lib/session";
import { readPhoto } from "@/lib/store";

export async function GET(_req: Request, ctx: RouteContext<"/api/photos/[file]">) {
  if (!(await isAdmin())) return new Response("Unauthorized", { status: 401 });
  const { file } = await ctx.params;
  const photo = await readPhoto(file);
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(photo.stream, {
    headers: {
      "Content-Type": photo.type,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
