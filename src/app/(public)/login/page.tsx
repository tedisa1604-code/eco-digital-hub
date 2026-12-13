import { Suspense } from "react";
import Link from "next/link";
import { LoginForm } from "@/components/auth/forms";
export const metadata = { title: "Log in" };
export default function Page() {
  return (
    <div className="container-page flex justify-center py-12 md:py-16">
      <div className="card w-full max-w-lg p-6 md:p-8">
        <h1 className="text-2xl">Log in</h1>
        <p className="mb-6 mt-1 text-sm">Welcome back to Eco Digital Hub.</p>
        <Suspense><LoginForm /></Suspense>
        <p className="mt-6 text-center text-sm">New here? <Link href="/register" className="font-semibold text-brand">Create an account</Link></p>
      </div>
    </div>
  );
}
