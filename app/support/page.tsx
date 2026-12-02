import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/appInfo";

export const metadata = { title: "Support · Time4Gains" };

export default function Support() {
  return (
    <main className="mid" style={{ maxWidth: 680, margin: "0 auto", padding: "32px 16px" }}>
      <h1>Time4Gains Support</h1>
      <p className="sub">Need help or found a bug? Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Include your iPhone model and iOS version if something isn&apos;t working.</p>

      <h2>Common questions</h2>
      <h3>How do I bring in my history from another app?</h3>
      <p>Export your workouts from Strong as a CSV file, then open Fitness, Import, and choose that file. You will see a preview before anything is saved, and sets you already imported are skipped. Weights are read as pounds.</p>
      <h3>I forgot my password.</h3>
      <p>On the sign-in screen tap Forgot password, enter your email, and open the link we send. It opens a web page where you choose a new password; then sign in again in the app.</p>
      <h3>The rest-timer notification didn&apos;t ring.</h3>
      <p>Check Settings, Notifications, Time4Gains on your iPhone, and that Focus or Do Not Disturb isn&apos;t silencing it.</p>
      <h3>How do I get my data out, or delete my account?</h3>
      <p>In the app, open Settings. Download my workouts gives you a CSV file. Delete my account removes your login, workouts and templates for good.</p>

      <p><Link href="/privacy">Privacy Policy</Link> · <Link href="/terms">Terms</Link></p>
    </main>
  );
}
