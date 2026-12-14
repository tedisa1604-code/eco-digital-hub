import { Suspense } from "react";
import { ForgotForm } from "@/components/auth/forms";
import { getT } from "@/i18n/server";
export async function generateMetadata() { return { title: (await getT())("auth.metaForgot") }; }
export default function Page() { return <Suspense><ForgotForm /></Suspense>; }
