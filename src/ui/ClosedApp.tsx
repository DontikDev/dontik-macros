import { Ban, ShieldOff } from "lucide-react";

export default function ClosedApp() {
  return (
    <main style={{
      minHeight: "100vh", display: "grid", placeItems: "center",
      padding: 32, boxSizing: "border-box",
      background: "radial-gradient(circle at 50% 35%, #17251b 0%, #0b0f0c 48%, #080a09 100%)",
      color: "#f2f5f2", fontFamily: "Inter, Segoe UI, sans-serif"
    }}>
      <section style={{
        width: "min(100%, 560px)", textAlign: "center",
        padding: "52px 38px", border: "1px solid #29382d",
        borderRadius: 24, background: "rgba(14, 20, 16, .94)",
        boxShadow: "0 24px 90px rgba(0,0,0,.45)"
      }}>
        <div style={{
          width: 76, height: 76, margin: "0 auto 24px", borderRadius: 22,
          display: "grid", placeItems: "center", color: "#ff7777",
          background: "rgba(255, 90, 90, .10)", border: "1px solid rgba(255,120,120,.25)"
        }}>
          <Ban size={38} strokeWidth={1.8} />
        </div>
        <div style={{ color: "#83ff65", fontSize: 13, fontWeight: 700, letterSpacing: 3, marginBottom: 14 }}>
          DONTIK SOFTWARE
        </div>
        <h1 style={{ fontSize: 32, lineHeight: 1.15, margin: "0 0 18px", fontWeight: 750 }}>
          Dontik Macros закрыт
        </h1>
        <p style={{ color: "#c0c9c1", fontSize: 16, lineHeight: 1.7, margin: "0 auto 26px", maxWidth: 430 }}>
          Поддержка приложения прекращена. Использование Dontik Macros больше недоступно.
        </p>
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "center", gap: 9,
          color: "#89958b", fontSize: 13, borderTop: "1px solid #263129", paddingTop: 22
        }}>
          <ShieldOff size={16} />
          <span>Приложение официально закрыто</span>
        </div>
      </section>
    </main>
  );
}
