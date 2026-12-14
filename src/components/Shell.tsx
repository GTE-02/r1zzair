"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useAuth } from "./AuthProvider";
import {
  IconBell, IconChevronDown, IconCookie, IconLogout, IconMenu, IconStar, IconTicket, IconUser, IconX,
} from "./Icons";

export function Logo({ dark }: { dark?: boolean }) {
  return (
    <Link href="/" className={`logo${dark ? " dark" : ""}`} aria-label="R1zz Air home">
      <b>R1ZZ</b><span>AIR</span>
    </Link>
  );
}

const NAV = [
  { href: "/trips", label: "My Trips" },
  { href: "/check-in", label: "Check-In" },
  { href: "/status", label: "Flight Status" },
  { href: "/points", label: "R1zz Points" },
];

export function Header() {
  const { session, account, openSignIn, signOut } = useAuth();
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const [user, setUser] = useState(false);

  useEffect(() => { setMenu(false); setUser(false); }, [path]);

  return (
    <>
      <header className="hdr">
        <div className="hdr-inner">
          <Logo />
          <nav className="nav" aria-label="Main">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className={path.startsWith(n.href) ? "active" : ""}>{n.label}</Link>
            ))}
            {session && (
              <span className="user-chip">
                {session.username} <em>· {(account?.balance ?? 0).toLocaleString("en-US")} mi</em>
              </span>
            )}
          </nav>
          <div className="hdr-right">
            <span className="flag" title="Robux (RBX) - English" />
            <button className="icon-btn" aria-label="Notifications"><IconBell size={22} /></button>
            <div className="rel">
              <button className="icon-btn" aria-label="Account" onClick={() => (session ? setUser((v) => !v) : openSignIn())}>
                <IconUser size={22} />
              </button>
              {user && session && (
                <div className="dropdown">
                  <div style={{ padding: "8px 12px", fontWeight: 800 }}>
                    {session.displayName}
                    <div className="muted" style={{ fontWeight: 600, fontSize: 12 }}>
                      {(account?.balance ?? 0).toLocaleString("en-US")} miles · {account?.tier ?? "Silver"}
                    </div>
                  </div>
                  <hr />
                  <Link href="/trips"><IconTicket size={18} /> My Trips</Link>
                  <Link href="/points"><IconStar size={18} /> R1zz Points</Link>
                  <hr />
                  <button onClick={() => void signOut()}><IconLogout size={18} /> Sign out</button>
                </div>
              )}
            </div>
            <button className="icon-btn menu-btn" aria-label="Menu" onClick={() => setMenu((v) => !v)}>
              {menu ? <IconX size={24} /> : <IconMenu size={24} />}
            </button>
          </div>
        </div>
      </header>
      <div className={`mobile-nav${menu ? " open" : ""}`}>
        {NAV.map((n) => <Link key={n.href} href={n.href}>{n.label}</Link>)}
        {session ? (
          <a href="#" onClick={(e) => { e.preventDefault(); void signOut(); }}>Sign out ({session.username})</a>
        ) : (
          <a href="#" onClick={(e) => { e.preventDefault(); openSignIn(); }}>Sign in</a>
        )}
      </div>
    </>
  );
}

export function Footer() {
  return (
    <footer className="ftr">
      <div className="container">
        <div className="ftr-top">
          <Logo dark />
          <span className="lang-pill"><span className="flag" style={{ width: 18, height: 18, borderColor: "#1f0053" }} /> Robux (RBX) - English <IconChevronDown size={14} /></span>
        </div>
        <div className="ftr-cols">
          <div>
            <h4>About R1zz Air</h4>
            <ul><li>News</li><li>Investors</li><li>Work with us</li><li>Sustainability</li></ul>
          </div>
          <div>
            <h4>Legal information</h4>
            <ul><li><Link href="/terms">Terms and conditions</Link></li><li><Link href="/privacy">Privacy Policy</Link></li><li>Accessibility Plan</li><li>Legal information</li></ul>
          </div>
          <div>
            <h4>Other services</h4>
            <ul><li>Cargo</li><li>Corporate program</li><li>Hotels</li></ul>
          </div>
        </div>
        <h4 style={{ marginTop: 26 }}>Need help?</h4>
        <p className="muted" style={{ fontSize: 12 }}>
          Find answers to the most frequently asked questions in our FAQ section. R1zz Air is a Roblox roleplay airline and is not affiliated with any real-world airline.
        </p>
        <p className="copy">Copyright 2026 R1zz Air, Inc. All rights reserved. All times shown in UTC.</p>
      </div>
    </footer>
  );
}

export function CookieBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { setShow(localStorage.getItem("r1zz_cookies") !== "1"); } catch { setShow(true); }
  }, []);
  if (!show) return null;
  const accept = () => {
    try { localStorage.setItem("r1zz_cookies", "1"); } catch { /* ignore */ }
    setShow(false);
  };
  return (
    <div className="cookie" role="region" aria-label="Cookie notice">
      <div className="cookie-inner">
        <span className="icon-circle lg"><IconCookie size={26} /></span>
        <div>
          <strong>We use cookies</strong>
          <p>R1zz Air uses cookies to improve your experience, personalize offers and analyze traffic. By continuing to browse, you agree to our Cookie Policy.</p>
        </div>
        <div className="btns">
          <button className="btn btn-outline" onClick={accept}>Preferences</button>
          <button className="btn btn-primary" onClick={accept}>Accept all</button>
        </div>
      </div>
    </div>
  );
}

export function Shell({ children, bare }: { children: ReactNode; bare?: boolean }) {
  return (
    <>
      <Header />
      <main>{children}</main>
      {!bare && <Footer />}
      <CookieBanner />
    </>
  );
}

export function TripStrip({ children }: { children: ReactNode }) {
  return (
    <div className="strip">
      <div className="strip-inner">{children}</div>
    </div>
  );
}
