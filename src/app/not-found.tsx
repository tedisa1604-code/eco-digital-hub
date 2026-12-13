import Link from "next/link";
export default function NotFound() {
  return (<main id="main" className="container-page flex min-h-[60vh] flex-col items-center justify-center text-center">
    <h1 className="text-3xl">Page not found</h1><p className="mt-2">The page you’re looking for doesn’t exist or you don’t have access to it.</p>
    <Link href="/" className="btn-primary mt-6 no-underline">Back to home</Link></main>);
}
