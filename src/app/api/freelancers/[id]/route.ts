import { handler, ok, HttpError } from "@/lib/api";
import { getFreelancer } from "@/lib/freelancers";
type Ctx = { params: Promise<{ id: string }> };
export const GET = handler<Ctx>(async (_r, { params }) => {
  const f = await getFreelancer((await params).id);
  if (!f) throw new HttpError(404, "Freelancer not found");
  return ok(f);
});
