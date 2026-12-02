import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/appInfo";

export const metadata = { title: "Terms · Time4Gains" };

export default function Terms() {
  return (
    <main className="mid" style={{ maxWidth: 680, margin: "0 auto", padding: "32px 16px" }}>
      <h1>Terms of Use</h1>
      <p className="sub">Time4Gains · Last updated December 2026</p>

      <h2>The app</h2>
      <p>Time4Gains is a free workout log made by Chris Cush. It is provided as is, without promises that it will always be available or free of bugs. Please keep your own copy of anything you care about (Settings has a download button).</p>

      <h2>Using it</h2>
      <p>Use it for your own workout tracking. Don&apos;t try to break into other people&apos;s data or interfere with the service. Your account is yours, and you can delete it at any time in Settings.</p>

      <h2>Not medical advice</h2>
      <p>Anything the app shows is simple math on your own numbers, not medical or coaching advice. Train within your limits and talk to a professional about health concerns.</p>

      <h2>Changes and contact</h2>
      <p>We may update the app or these terms. Questions: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. See the <Link href="/privacy">privacy policy</Link> for how your data is handled.</p>
    </main>
  );
}
