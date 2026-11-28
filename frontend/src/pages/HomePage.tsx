import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileCheck2,
  FileSearch,
  Globe2,
  ScanEye,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { TiltCard } from "../components/TiltCard";
import type { AppPage, HealthStatus } from "../types/veridica";

interface HomePageProps {
  onNavigate: (page: AppPage) => void;
  health: HealthStatus | null;
}

const IMAGE_FEATURES = [
  "AI-generated image detection",
  "Image authenticity analysis",
  "Confidence score",
  "Detailed detection report",
  "Downloadable PDF",
];

const NEWS_FEATURES = [
  "News claim analysis",
  "URL-based verification",
  "Source credibility analysis",
  "Evidence and supporting links",
  "Downloadable PDF report",
];

export function HomePage({ onNavigate, health }: HomePageProps) {
  return (
    <div className="relative z-10 mx-auto max-w-7xl px-4 pb-20 pt-10 sm:px-6 lg:px-8">
      {/* Hero Section */}
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55 }}
        className="mx-auto max-w-4xl text-center"
      >
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
          <Sparkles className="h-3.5 w-3.5" />
          AI Digital Forensics & Evidence Intelligence
        </div>

        <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
          <span className="bg-gradient-to-r from-white via-cyan-100 to-blue-400 bg-clip-text text-transparent">
            TRUTH DESERVES TO BE VERIFIED.
          </span>
        </h1>

        <p className="mx-auto mt-5 max-w-2xl font-heading text-base leading-relaxed text-slate-300 sm:text-lg">
          Detect synthetic images. Investigate misleading headlines. Make informed
          decisions with AI-powered verification.
        </p>

        {/* Live Telemetry Strip */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-1.5">
            <Cpu className="h-3.5 w-3.5 text-cyan-400" />
            Detector:{" "}
            <strong className="text-slate-200">
              {health?.smaug_model_id || "abacusai/Smaug-AI-Image-Detector"}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-1.5">
            <Globe2 className="h-3.5 w-3.5 text-violet-400" />
            Evidence Engine:{" "}
            <strong className="text-slate-200">
              {health?.search_provider || "Live Web Search"}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-1.5">
            <FileCheck2 className="h-3.5 w-3.5 text-emerald-400" />
            Forensic Export: <strong className="text-slate-200">PDF Reports</strong>
          </span>
        </div>
      </motion.section>

      {/* Two Prominent Interactive Tool Cards */}
      <section
        aria-label="Verification Tools"
        className="mt-14 grid gap-8 lg:grid-cols-2"
      >
        {/* TOOL 1: IMAGE IDENTIFIER */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.12 }}
        >
          <TiltCard className="h-full">
            <div className="glass-card group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl p-7 sm:p-8 transition-all duration-300 hover:border-cyan-400/45">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/35 bg-gradient-to-br from-cyan-500/20 to-blue-600/20 text-cyan-300">
                    <ScanEye className="h-7 w-7" />
                  </div>
                  <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                    SMAUG Vision Engine
                  </span>
                </div>

                <h2 className="mt-6 font-heading text-2xl font-bold text-white sm:text-3xl">
                  AI Image Identifier
                </h2>

                <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                  Discover whether an image is authentic, AI-generated, or
                  potentially manipulated using advanced AI detection technology.
                </p>

                <ul className="mt-6 space-y-2.5">
                  {IMAGE_FEATURES.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-center gap-2.5 text-sm text-slate-200"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-400" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => onNavigate("image")}
                  className="group/btn flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3.5 text-sm font-semibold text-white transition-all hover:from-cyan-400 hover:to-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  <span>Analyze an Image</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" />
                </button>
              </div>
            </div>
          </TiltCard>
        </motion.div>

        {/* TOOL 2: NEWS CLAIM VERIFICATION */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.22 }}
        >
          <TiltCard className="h-full">
            <div className="glass-card group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl p-7 sm:p-8 transition-all duration-300 hover:border-violet-400/45">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-400/35 bg-gradient-to-br from-violet-500/20 to-blue-600/20 text-violet-300">
                    <FileSearch className="h-7 w-7" />
                  </div>
                  <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                    Evidence-Based Fact Check
                  </span>
                </div>

                <h2 className="mt-6 font-heading text-2xl font-bold text-white sm:text-3xl">
                  News Claim Verification
                </h2>

                <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                  Investigate news claims using AI-powered analysis, credible
                  sources, and evidence-based verification.
                </p>

                <ul className="mt-6 space-y-2.5">
                  {NEWS_FEATURES.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-center gap-2.5 text-sm text-slate-200"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-violet-400" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => onNavigate("news")}
                  className="group/btn flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-blue-600 px-6 py-3.5 text-sm font-semibold text-white transition-all hover:from-violet-500 hover:to-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                >
                  <span>Verify a News Claim</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" />
                </button>
              </div>
            </div>
          </TiltCard>
        </motion.div>
      </section>

      {/* Scientific Honesty & Methodology Banner */}
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.32 }}
        className="mt-12 glass-panel rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-300">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          <strong className="text-slate-100">Scientific Transparency:</strong>{" "}
          VERIDICA distinguishes between probabilistic AI detection signals and
          definitive proof. Image scores represent model confidence—not absolute
          certainty—and news verdicts are strictly grounded in retrieved public
          sources without fabricating citations.
        </div>
      </motion.section>
    </div>
  );
}
