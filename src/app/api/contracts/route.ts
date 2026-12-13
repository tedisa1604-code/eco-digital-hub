import { handler, ok, requireUser } from "@/lib/api";
import { myContracts } from "@/lib/contracts";
export const GET = handler(async () => {
  const user = await requireUser();
  return ok({ items: await myContracts(user.id) });
});
