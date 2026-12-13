import { redirect } from "next/navigation";
import { pageUser } from "@/lib/session-guard";
export default async function Dash() {
  const u = await pageUser();
  redirect(u.roles.includes("admin") ? "/admin" : u.primaryRole === "client" ? "/dashboard/client" : "/dashboard/freelancer");
}
