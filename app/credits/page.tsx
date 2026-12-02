export const metadata = { title: "Credits · Time4Gains" };

const LIBS = [
  ["Next.js", "MIT"], ["React", "MIT"], ["Supabase JS", "MIT"], ["Capacitor (core, iOS, App, Haptics, Local Notifications, Splash Screen)", "MIT"], ["react-body-highlighter", "MIT"],
];

export default function Credits() {
  return (
    <main className="mid" style={{ maxWidth: 680, margin: "0 auto", padding: "32px 16px" }}>
      <h1>Credits</h1>
      <p className="sub">Time4Gains is built with these open-source libraries.</p>
      <ul>{LIBS.map(([n, l]) => <li key={n}>{n} — {l} license</li>)}</ul>
      <p className="row-sub">The MIT license permits use, copying and modification provided the copyright notice and permission notice are kept. Full license texts are available from each project&apos;s repository.</p>
    </main>
  );
}
