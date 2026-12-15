import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, type Role } from "./auth";
/** For server pages: redirect to login when signed out, and to the person's own home when the role doesn't match. */
export async function pageUser(role?: Role | Role[]) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const need = role ? (Array.isArray(role) ? role : [role]) : null;
  if (need && !need.some((r) => user.roles.includes(r)))
    redirect(user.roles.includes("admin") ? "/admin" : user.roles.includes("moderator") && need.includes("admin") ? "/admin/moderation" : "/dashboard");
  return user;
}
