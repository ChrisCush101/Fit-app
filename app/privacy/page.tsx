import { SUPPORT_EMAIL } from "@/lib/appInfo";

export const metadata = { title: "Privacy · Time4Gains" };

export default function Privacy() {
  return (
    <main className="mid" style={{ maxWidth: 680, margin: "0 auto", padding: "32px 16px" }}>
      <h1>Privacy Policy</h1>
      <p className="sub">Time4Gains · Last updated December 2026</p>

      <h2>Who we are</h2>
      <p>Time4Gains is a workout log with progress tracking, made by Chris Cush, an individual developer. Questions about this policy: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>

      <h2>What we collect</h2>
      <p>Only what the app needs to work:</p>
      <ul>
        <li>Your email address and a password (the password is stored scrambled by the sign-in service and can&apos;t be read by anyone).</li>
        <li>Your first name, if you choose to give one. It is optional and only used to greet you.</li>
        <li>The workouts and templates you log or import: exercises, weights, reps, times, dates and notes. This is fitness data, and we treat it as sensitive.</li>
        <li>Your look settings (theme and color).</li>
      </ul>
      <p>We do not collect your location, contacts, photos, advertising ID, or device identifiers. Time4Gains has no ads, no analytics or tracking tools, and no AI features. It does not read or write Apple Health.</p>

      <h2>How we use it</h2>
      <p>To sign you in, save your workouts, and show your history and progress math. We do not sell your data, share it for advertising, or use it to train AI models.</p>

      <h2>Who handles it</h2>
      <p>Your data is stored with Supabase (database and sign-in), and the website is hosted by Vercel. They process it only to run the service for us. Each signed-in person can read only their own rows. Notifications for the rest timer are scheduled on your own phone and send nothing to any server.</p>

      <h2>How long we keep it</h2>
      <p>For as long as your account exists. When you delete your account in Settings, your workouts, templates and login are removed from our database.</p>

      <h2>Your choices</h2>
      <ul>
        <li>Download all your workouts as a CSV file in Settings.</li>
        <li>Change or remove your name in Settings.</li>
        <li>Delete your account and all its data in Settings (Delete my account).</li>
        <li>Turn rest-timer notifications off in your phone&apos;s Settings, Notifications, Time4Gains.</li>
        <li>You can also email us to ask for a copy of your data or to have it deleted.</li>
      </ul>

      <h2>Children</h2>
      <p>Time4Gains is not directed to children under 13, and we do not knowingly collect their data. If you believe a child has made an account, email us and we will delete it.</p>

      <h2>Not medical advice</h2>
      <p>Strength estimates and stall alerts are simple math on what you log. They are not medical or coaching advice. Check with a professional before changing your training if you have health concerns.</p>

      <h2>Changes</h2>
      <p>If this policy changes, we will update the date above and, for meaningful changes, tell you in the app.</p>
    </main>
  );
}
