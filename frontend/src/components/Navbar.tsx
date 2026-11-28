import { motion } from "framer-motion";
import {
  FileSearch,
  Home,
  Info,
  Menu,
  Moon,
  ScanEye,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { useState } from "react";
import type { AppPage, HealthStatus } from "../types/veridica";

interface NavbarProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  health: HealthStatus | null;
  onReplayIntro: () => void;
}

const NAV_ITEMS: { id: AppPage; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "image", label: "Image Identifier", icon: ScanEye },
  { id: "news", label: "News Verification", icon: FileSearch },
  { id: "about", label: "About", icon: Info },
];

export function Navbar({
  currentPage,
  onNavigate,
  isDark,
  onToggleTheme,
  health,
  onReplayIntro,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (page: AppPage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-cyan-500/15 bg-[#050814]/80 backdrop-blur-xl transition-colors dark:bg-[#050814]/80">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <button
          type="button"
          onClick={() => handleNav("home")}
          className="group flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg"
        >
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/20 via-blue-600/20 to-violet-600/30 border border-cyan-400/40 transition-colors">
            <ShieldCheck className="h-5 w-5 text-cyan-300" />
          </div>
          <div>
            <span className="font-display text-lg font-bold tracking-[0.2em] bg-gradient-to-r from-white via-cyan-200 to-blue-400 bg-clip-text text-transparent">
              VERIDICA
            </span>
            <p className="text-[10px] uppercase tracking-[0.22em] text-slate-400">
              Digital Truth Intelligence
            </p>
          </div>
        </button>

        {/* Desktop Nav */}
        <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  active
                    ? "text-cyan-300"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-xl bg-cyan-500/12 border border-cyan-400/30"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5">
          {/* System Status Pill */}
          <div
            title={
              health
                ? `Backend: ${health.status} | SMAUG: ${health.smaug_ready ? "Ready" : "Pending Weights"}`
                : "Connecting to backend..."
            }
            className="hidden sm:flex items-center gap-2 rounded-full border border-slate-700/70 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                health
                  ? health.smaug_ready
                    ? "bg-emerald-400"
                    : "bg-amber-400"
                  : "bg-rose-400"
              }`}
            />
            <span className="font-medium">
              {health ? (health.smaug_ready ? "Systems Online" : "API Online") : "Offline"}
            </span>
          </div>

          <button
            type="button"
            onClick={onReplayIntro}
            className="hidden lg:inline-flex items-center rounded-lg border border-slate-700/70 bg-slate-900/60 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-400/40 hover:text-cyan-200 transition-colors"
          >
            Replay Intro
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/70 bg-slate-900/60 text-slate-300 hover:border-cyan-400/40 hover:text-cyan-300 transition-colors"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="flex md:hidden h-9 w-9 items-center justify-center rounded-xl border border-slate-700/70 bg-slate-900/60 text-slate-200"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-cyan-500/15 bg-[#060b1b]/95 px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                  active
                    ? "bg-cyan-500/15 text-cyan-300 border border-cyan-400/30"
                    : "text-slate-300 hover:bg-white/5"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
