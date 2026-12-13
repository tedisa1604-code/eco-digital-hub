import { Suspense } from "react";
import Link from "next/link"; void Link;
import { ResetForm } from "@/components/auth/forms";
export const metadata = { title: "Choose a new password" };
export default function Page() {
  return (
    <div className="container-page flex justify-center py-12 md:py-16">
      <div className="card w-full max-w-lg p-6 md:p-8">
        <h1 className="text-2xl">Choose a new password</h1>
        <p className="mb-6 mt-1 text-sm">For your security, this signs you out of every device.</p>
        <Suspense><ResetForm /></Suspense>
        
      </div>
    </div>
  );
}
