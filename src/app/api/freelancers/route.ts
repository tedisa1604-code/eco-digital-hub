import { handler, ok } from "@/lib/api";
import { freelancerQuerySchema } from "@/lib/validators";
import { searchFreelancers } from "@/lib/freelancers";
export const GET = handler(async (req) =>
  ok(await searchFreelancers(freelancerQuerySchema.parse(Object.fromEntries(new URL(req.url).searchParams)))));
