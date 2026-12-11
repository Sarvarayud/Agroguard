// A set of soft, slowly-floating blurred color blobs used as an animated
// background layer on the onboarding and auth screens. Purely decorative -
// wrap your screen's content in <div className="animated-bg-content"> as a sibling.
export default function FloatingBackground({ variant = "light" }) {
  const palettes = {
    light: ["#8fd39a", "#6bc4c8", "#7aa8f0", "#f3b866"],
    dark: ["rgba(255,255,255,0.35)", "rgba(255,255,255,0.2)", "rgba(255,255,255,0.3)", "rgba(255,255,255,0.15)"],
  };
  const colors = palettes[variant] || palettes.light;

  return (
    <>
      <div className="floating-blob blob-1" style={{ width: 220, height: 220, top: -60, left: -60, background: colors[0] }} />
      <div className="floating-blob blob-2" style={{ width: 180, height: 180, top: 120, right: -70, background: colors[1] }} />
      <div className="floating-blob blob-3" style={{ width: 200, height: 200, bottom: 60, left: -50, background: colors[2] }} />
      <div className="floating-blob blob-4" style={{ width: 150, height: 150, bottom: -50, right: -30, background: colors[3] }} />
    </>
  );
}
