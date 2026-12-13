import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, type Role } from "./auth";
/** For server pages: redirect to login when signed out, to /dashboard when the role doesn't match. */
export async function pageUser(role?: Role) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (role && !user.roles.includes(role)) redirect(user.roles.includes("admin") ? "/admin" : "/dashboard");
  return user;
}
