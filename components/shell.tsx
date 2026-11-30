"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  Cable,
  ScrollText,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Mail,
  Menu,
  ShieldAlert,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SignOut } from "@/components/session";
import type { PublicAccess } from "@/lib/auth/types";
import { COPY } from "@/lib/labels";

const NAV = [
  { href: "/", label: COPY.overview, icon: LayoutDashboard },
  { href: "/projects", label: COPY.projects, icon: FolderKanban },
  { href: "/updates", label: COPY.updates, icon: Inbox },
  { href: "/risks", label: COPY.risks, icon: ShieldAlert },
  { href: "/mitigations", label: COPY.navMitigations, icon: ListChecks },
  { href: "/drafts", label: COPY.drafts, icon: Mail },
  { href: "/sources", label: COPY.sources, icon: Cable },
  { href: "/audit", label: COPY.audit, icon: ScrollText },
];

function active(path: string, href: string) {
  if (href === "/") return path === "/";
  return path === href || path.startsWith(`${href}/`);
}

function Wordmark() {
  return (
    <div className="flex items-center gap-3 px-2">
      <span className="grid grid-cols-2 gap-0.5" aria-hidden="true">
        <i className="block h-2.5 w-2.5 rounded-[3px] bg-[#3f6b52]" />
        <i className="block h-2.5 w-2.5 rounded-[3px] bg-[#e0b15a]" />
        <i className="block h-2.5 w-2.5 rounded-[3px] bg-[#d0653a]" />
        <i className="block h-2.5 w-2.5 rounded-[3px] bg-[#8f2d2d]" />
      </span>
      <span>
        <span className="block font-serif text-lg leading-none text-white">Marlow</span>
        <span className="mt-1 block text-[11px] uppercase tracking-[0.14em] text-white/50">Atelier</span>
      </span>
    </div>
  );
}

function NavLinks({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  return (
    <nav className="mt-8 grid gap-1" aria-label="Studio">
      {NAV.map((item) => {
        const Icon = item.icon;
        const isActive = active(path, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className="nav-link"
            data-active={isActive}
            aria-current={isActive ? "page" : undefined}
            onClick={onNavigate}
          >
            <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function roleLabel(access: PublicAccess) {
  if (access.role === "admin") return COPY.roleAdmin;
  if (access.role === "editor") return COPY.roleEditor;
  return COPY.roleReader;
}

function Banner({ access }: { access: PublicAccess }) {
  if (access.authMode === "demo") {
    return (
      <p className="banner" role="status">
        {COPY.demoReadOnly}
      </p>
    );
  }
  if (!access.signedIn) {
    return (
      <p className="banner" role="status">
        {COPY.signInToChange}{" "}
        <Link href="/login">{COPY.signIn}</Link>
      </p>
    );
  }
  return (
    <p className="banner" role="status">
      {COPY.signedInAs} {roleLabel(access)}. {access.persistence === "memory" ? COPY.memoryWarning : COPY.savedDb} <SignOut />
    </p>
  );
}

export function Shell({ children, access }: { children: React.ReactNode; access: PublicAccess }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [path]);

  return (
    <Tooltip.Provider delayDuration={400} skipDelayDuration={300}>
      <a className="skip" href="#content">
        {COPY.skip}
      </a>
      <div className="lg:grid lg:min-h-dvh lg:grid-cols-[232px_1fr]">
        <aside className="sticky top-0 hidden h-dvh flex-col bg-[#161410] px-3 py-5 lg:flex">
          <Wordmark />
          <NavLinks path={path} />
          <p className="mt-auto px-3 text-xs text-white/45">
            {access.authMode === "demo" ? COPY.sidebarDemo : access.persistence === "postgres" ? COPY.savedDb : COPY.sidebarMemory}
          </p>
        </aside>
        <div className="min-w-0">
          <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--line)] bg-[var(--paper)]/90 px-4 py-3 backdrop-blur lg:hidden">
            <button className="btn btn-ghost btn-small" type="button" onClick={() => setOpen(true)}>
              <Menu size={16} aria-hidden="true" />
              {COPY.menu}
            </button>
            <span className="font-serif text-lg">Marlow</span>
          </div>
          <main id="content" className="mx-auto w-full max-w-[1180px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
            <Banner access={access} />
            {children}
          </main>
        </div>
      </div>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="nav-sheet" aria-describedby={undefined}>
            <Dialog.Title className="sr-only">{COPY.menu}</Dialog.Title>
            <div className="flex items-start justify-between">
              <Wordmark />
              <Dialog.Close className="btn btn-ghost btn-small" style={{ color: "white", borderColor: "rgba(255,255,255,0.16)" }}>
                <X size={16} aria-hidden="true" />
                {COPY.close}
              </Dialog.Close>
            </div>
            <NavLinks path={path} onNavigate={() => setOpen(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Tooltip.Provider>
  );
}
