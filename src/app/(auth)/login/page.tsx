import { Suspense } from "react";
import { LoginForm } from "@/components/auth/forms";
import { getT } from "@/i18n/server";
export async function generateMetadata() { return { title: (await getT())("auth.metaLogin") }; }
export default function Page() { return <Suspense><LoginForm /></Suspense>; }
