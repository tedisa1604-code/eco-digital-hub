import { handler, limit, requireUser } from "@/lib/api";

import { audit } from "@/lib/audit";
import { exportUserData } from "@/lib/privacy";

/** "Download my data": a JSON copy of everything held about the signed-in person. */
export const GET = handler(async () => {
  const user = await requireUser();
  await limit(`export:${user.id}`, 5, 3600);
  const data = await exportUserData(user.id);
  await audit(user.id, "privacy.data_exported", "user", user.id);
  return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store",
    "Content-Disposition": `attachment; filename="eco-digital-hub-my-data-${new Date().toISOString().slice(0, 10)}.json"` } });
});
