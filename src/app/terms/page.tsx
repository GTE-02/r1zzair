import { Shell } from "@/components/Shell";

export const metadata = { title: "Terms of Service - R1zz Air" };

export default function Page() {
  return (
    <Shell>
      <div className="container" style={{ maxWidth: 820, paddingBottom: 40 }}>
        <div className="steps-title"><h1>Terms of Service</h1><p>Last updated December 2026</p></div>
        <div className="panel mt-24" style={{ lineHeight: 1.65 }}>
          <p>By using the R1zz Air website and game you agree to these terms.</p>
          <h3 className="mt-16">What R1zz Air is</h3>
          <p>R1zz Air is a Roblox roleplay airline. Flights, tickets and R1zz Points are part of the game and have no real-world value. Flights can only be booked on the day they operate, and schedules, aircraft and times can change at any time.</p>
          <h3 className="mt-16">Your account</h3>
          <p>You sign in with your own Roblox account. You are responsible for activity on it. Don&apos;t share your login or try to use someone else&apos;s account.</p>
          <h3 className="mt-16">Passes and Robux</h3>
          <p>Game Passes (Permanent Premium Economy, Business and First Class, Investor and Investor Lite) are sold through Roblox and are subject to Roblox&apos;s own terms and refund rules. Benefits such as lounge access and monthly R1zz Points apply while the pass is in your Roblox inventory and the program runs.</p>
          <h3 className="mt-16">R1zz Points</h3>
          <p>R1zz Points have no cash value, can&apos;t be sold or transferred, and may be adjusted or removed if they were earned through abuse or mistakes.</p>
          <h3 className="mt-16">Fair use</h3>
          <p>Don&apos;t attack, overload or try to get around the website or game. We may cancel bookings or remove access for abuse.</p>
          <p className="fine mt-16">R1zz Air is a fan-made roleplay project and is not affiliated with any real-world airline or with Roblox Corporation. These terms are a plain-language summary, not legal advice.</p>
        </div>
      </div>
    </Shell>
  );
}
