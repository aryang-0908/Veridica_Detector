import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { CinematicIntro } from "./animations/CinematicIntro";
import { Navbar } from "./components/Navbar";
import { ParticleBackground } from "./components/ParticleBackground";
import { AboutPage } from "./pages/AboutPage";
import { HomePage } from "./pages/HomePage";
import { ImageIdentifierPage } from "./pages/ImageIdentifierPage";
import { NewsVerificationPage } from "./pages/NewsVerificationPage";
import { fetchHealthStatus } from "./services/api";
import type { AppPage, HealthStatus } from "./types/veridica";

export function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [currentPage, setCurrentPage] = useState<AppPage>("home");
  const [isDark, setIsDark] = useState(true);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
      root.classList.remove("light");
    } else {
      root.classList.remove("dark");
      root.classList.add("light");
    }
  }, [isDark]);

  useEffect(() => {
    let mounted = true;
    const loadHealth = async () => {
      try {
        const status = await fetchHealthStatus();
        if (mounted) setHealth(status);
      } catch {
        if (mounted) setHealth(null);
      }
    };
    loadHealth();
    const timer = window.setInterval(loadHealth, 30000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div
      className={`relative min-h-screen cyber-grid transition-colors ${
        isDark ? "bg-[#050814] text-slate-100" : "bg-slate-100 text-slate-900"
      }`}
    >
      <ParticleBackground />

      <AnimatePresence>
        {showIntro && (
          <CinematicIntro onComplete={() => setShowIntro(false)} />
        )}
      </AnimatePresence>

      {!showIntro && (
        <div className="relative z-10 flex min-h-screen flex-col">
          <Navbar
            currentPage={currentPage}
            onNavigate={setCurrentPage}
            isDark={isDark}
            onToggleTheme={() => setIsDark((prev) => !prev)}
            health={health}
            onReplayIntro={() => setShowIntro(true)}
          />

          <main className="flex-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentPage}
                initial={{ opacity: 0, y: 12, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.99 }}
                transition={{ duration: 0.28, ease: "easeOut" }}
              >
                {currentPage === "home" && (
                  <HomePage onNavigate={setCurrentPage} health={health} />
                )}
                {currentPage === "image" && <ImageIdentifierPage />}
                {currentPage === "news" && <NewsVerificationPage />}
                {currentPage === "about" && <AboutPage health={health} />}
              </motion.div>
            </AnimatePresence>
          </main>

          <footer className="border-t border-cyan-500/10 bg-[#040711]/80 py-5 text-center text-xs text-slate-500">
            VERIDICA — AI-Powered Image Detection & Evidence-Based News
            Verification Platform
          </footer>
        </div>
      )}
    </div>
  );
}

export default App;
