import { Suspense } from "react";
import Link from "next/link";
import { RegisterForm } from "@/components/auth/forms";
export const metadata = { title: "Join Eco Digital Hub" };
export default function Page() {
  return (
    <div className="container-page flex justify-center py-12 md:py-16">
      <div className="card w-full max-w-lg p-6 md:p-8">
        <h1 className="text-2xl">Join Eco Digital Hub</h1>
        <p className="mb-6 mt-1 text-sm">Create your free account.</p>
        <Suspense><RegisterForm /></Suspense>
        <p className="mt-6 text-center text-sm">Already have an account? <Link href="/login" className="font-semibold text-brand">Log in</Link></p>
      </div>
    </div>
  );
}
