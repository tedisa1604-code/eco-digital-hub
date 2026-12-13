import { handler, ok, requireUser } from "@/lib/api";
import { contractDetail } from "@/lib/contracts";
type Ctx = { params: Promise<{ id: string }> };
export const GET = handler<Ctx>(async (_r, { params }) => ok(await contractDetail((await params).id, await requireUser())));
