import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/forms";
import { getT } from "@/i18n/server";
export async function generateMetadata() { return { title: (await getT())("auth.metaRegister") }; }
export default function Page() { return <Suspense><RegisterForm /></Suspense>; }
