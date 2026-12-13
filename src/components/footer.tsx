import Link from "next/link";
import { Logo } from "./logo";
export function Footer() {
  const cols = [
    { h: "For clients", l: [["Find talent", "/freelancers"], ["Post a job", "/dashboard/client/jobs/new"], ["How it works", "/how-it-works"]] },
    { h: "For freelancers", l: [["Find work", "/jobs"], ["Create a profile", "/register?role=freelancer"], ["Categories", "/categories"]] },
    { h: "Company", l: [["About us", "/about"], ["Terms of service", "/terms"], ["Privacy policy", "/privacy"]] },
  ];
  return (
    <footer className="mt-16 bg-navy text-slate-300">
      <div className="container-page grid gap-10 py-12 md:grid-cols-4">
        <div><Logo light /><p className="mt-3 text-sm">Connecting African talent with global opportunities.</p></div>
        {cols.map((c) => (
          <div key={c.h}><h2 className="text-sm font-semibold text-white">{c.h}</h2>
            <ul className="mt-3 space-y-2 text-sm">{c.l.map(([t, h]) => <li key={h}><Link href={h} className="text-slate-300 no-underline hover:text-white">{t}</Link></li>)}</ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs">© {new Date().getFullYear()} Eco Digital Hub. All rights reserved.</div>
    </footer>
  );
}
