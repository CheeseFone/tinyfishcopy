"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "App" },
  { href: "/trawl", label: "Trawl" },
  { href: "/product", label: "Product" },
  { href: "/tests", label: "Test Cases" },
  { href: "/pitch", label: "Pitch" },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 h-[48px] border-b"
      style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}>
      <Link href="/" className="flex items-center gap-2 font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors">
        <span className="text-lg">🐟</span>
        <span>LeadFish</span>
        <span className="text-xs px-2 py-0.5 rounded-full font-normal"
          style={{ background: "var(--accent)", color: "white", fontSize: "10px" }}>
          v0.1
        </span>
      </Link>
      <div className="flex items-center gap-1">
        {links.map((link) => {
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`px-3 py-1.5 rounded text-sm transition-colors ${
                isActive
                  ? "text-[var(--accent)] font-medium"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
