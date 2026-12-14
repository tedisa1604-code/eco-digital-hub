import { Suspense } from "react";
import { VerifyEmail } from "@/components/auth/forms";
import { getT } from "@/i18n/server";
export async function generateMetadata() { return { title: (await getT())("auth.metaVerify") }; }
export default function Page() { return <Suspense><VerifyEmail /></Suspense>; }
