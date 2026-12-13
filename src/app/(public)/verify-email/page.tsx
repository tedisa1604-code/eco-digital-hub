import { Suspense } from "react";
import Link from "next/link"; void Link;
import { VerifyEmail } from "@/components/auth/forms";
export const metadata = { title: "Verify your email" };
export default function Page() {
  return (
    <div className="container-page flex justify-center py-12 md:py-16">
      <div className="card w-full max-w-lg p-6 md:p-8">
        <h1 className="text-2xl">Verify your email</h1>
        <p className="mb-6 mt-1 text-sm">Confirming your email keeps your account secure.</p>
        <Suspense><VerifyEmail /></Suspense>
        
      </div>
    </div>
  );
}
