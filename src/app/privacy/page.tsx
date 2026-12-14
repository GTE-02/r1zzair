import { Shell } from "@/components/Shell";

export const metadata = { title: "Privacy Policy - R1zz Air" };

export default function Page() {
  return (
    <Shell>
      <div className="container" style={{ maxWidth: 820, paddingBottom: 40 }}>
        <div className="steps-title"><h1>Privacy Policy</h1><p>Last updated December 2026</p></div>
        <div className="panel mt-24" style={{ lineHeight: 1.65 }}>
          <p>R1zz Air is a Roblox roleplay airline. This page explains what the R1zz Air website and game scripts do with your information.</p>
          <h3 className="mt-16">What we collect</h3>
          <p>When you choose <b>Continue with Roblox</b>, Roblox shares with us your <b>Roblox user ID, username, display name and avatar picture</b> (the <code>openid</code> and <code>profile</code> permissions). We never receive your Roblox password or email address.</p>
          <p className="mt-8">We then store: your bookings (flight, cabin, seat, booking code), your R1zz Points balance and activity, check-in records, and any vouchers you redeem.</p>
          <h3 className="mt-16">How we use it</h3>
          <p>To sign you in, issue boarding passes, check you in at the in-game desk, confirm your passes, and keep your R1zz Points balance the same on the website and in the game. We don&apos;t sell your information and we don&apos;t use it for advertising.</p>
          <h3 className="mt-16">Cookies</h3>
          <p>We use one sign-in cookie (so you stay signed in) and a temporary cookie while you sign in with Roblox. We also remember your cookie-notice choice on your device.</p>
          <h3 className="mt-16">Who can see it</h3>
          <p>R1zz Air staff can see bookings and points to run the airline. Our database provider (Supabase) and hosting provider process data for us. Your Roblox username is visible to other players only where the game itself shows it.</p>
          <h3 className="mt-16">Your choices</h3>
          <p>You can sign out at any time, and you can remove R1zz Air from your Roblox account under Roblox Settings &rarr; Connections. To ask us to delete your R1zz Air data, contact R1zz Air staff in the R1zz Air Roblox community.</p>
          <p className="fine mt-16">R1zz Air is a fan-made roleplay project and is not affiliated with any real-world airline. This policy is a plain-language summary, not legal advice.</p>
        </div>
      </div>
    </Shell>
  );
}
