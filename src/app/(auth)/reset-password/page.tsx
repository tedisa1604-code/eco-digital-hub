import { Suspense } from "react";
import { ResetForm } from "@/components/auth/forms";
import { getT } from "@/i18n/server";
export async function generateMetadata() { return { title: (await getT())("auth.metaReset") }; }
export default function Page() { return <Suspense><ResetForm /></Suspense>; }
