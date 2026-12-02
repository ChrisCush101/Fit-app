export const metadata = { title: "Privacy · Time4Gains" };

export default function Privacy() {
  return (
    <main className="mid" style={{ maxWidth: 680, margin: "0 auto", padding: "32px 16px" }}>
      <h1>Privacy</h1>
      <p className="sub">Time4Gains (private beta) · Last updated November 2026</p>

      <h2>What this is</h2>
      <p>Time4Gains is a workout log with progress tracking, run as a small private beta by one person, Chris, for friends and family. It is a test version and may change or stop at any time.</p>

      <h2>What the app stores</h2>
      <p>Your name and email, a password (stored scrambled by the sign-in service, never readable), the workouts and workout templates you log or import, and your look settings (theme and color). That is all.</p>

      <h2>Where it lives</h2>
      <p>Your data is kept in a hosted database (Supabase), and the app is served by Vercel. The database is set up so each signed-in person can only read their own rows. As the person running the beta, Chris can technically see the database through its admin dashboard, and may look at it to fix bugs. It will not be sold, shared, used for ads, or used to train AI models. The app has no AI features and no ad or tracking tools.</p>

      <h2>Your controls</h2>
      <p>In Settings you can download all your workouts as a CSV file, change your name, or delete your account. Deleting your account removes your workouts, templates and login.</p>

      <h2>Not medical advice</h2>
      <p>Strength estimates and stall alerts are simple math on what you log. They are not medical or coaching advice. Check with a professional before changing your training if you have health concerns.</p>

      <h2>Questions</h2>
      <p>Ask the person who invited you to the beta.</p>
    </main>
  );
}
