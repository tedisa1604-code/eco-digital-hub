import { Suspense } from "react";
import Link from "next/link";
import { ForgotForm } from "@/components/auth/forms";
export const metadata = { title: "Reset your password" };
export default function Page() {
  return (
    <div className="container-page flex justify-center py-12 md:py-16">
      <div className="card w-full max-w-lg p-6 md:p-8">
        <h1 className="text-2xl">Reset your password</h1>
        <p className="mb-6 mt-1 text-sm">Enter your email and we will send you a reset link.</p>
        <Suspense><ForgotForm /></Suspense>
        <p className="mt-6 text-center text-sm"><Link href="/login" className="text-brand">Back to log in</Link></p>
      </div>
    </div>
  );
}
