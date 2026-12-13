import Link from "next/link";
import { Logo } from "@/components/logo";
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-slate-200"><div className="mx-auto flex h-16 max-w-5xl items-center px-4 sm:px-6"><Link href="/" aria-label="Eco Digital Hub home"><Logo /></Link></div></header>
      <main id="main" className="flex-1">{children}</main>
    </div>
  );
}
