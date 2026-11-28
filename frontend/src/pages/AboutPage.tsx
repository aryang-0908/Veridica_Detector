import { motion } from "framer-motion";
import { Cpu, Database, FileCheck2, Globe2, ShieldCheck } from "lucide-react";
import type { HealthStatus } from "../types/veridica";

interface AboutPageProps {
  health: HealthStatus | null;
}

export function AboutPage({ health }: AboutPageProps) {
  return (
    <div className="relative z-10 mx-auto max-w-5xl px-4 pb-20 pt-10 sm:px-6 lg:px-8 space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-3xl mx-auto"
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
          Platform Architecture
        </span>
        <h1 className="mt-4 font-display text-3xl font-extrabold text-white sm:text-4xl">
          ABOUT VERIDICA
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-300">
          See Beyond the Image. Verify Beyond the Headlines.
        </p>
      </motion.div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="glass-card rounded-3xl p-6 space-y-3">
          <div className="flex items-center gap-3 text-cyan-300">
            <Cpu className="h-6 w-6" />
            <h2 className="font-heading text-lg font-bold text-white">
              SMAUG Image Forensics
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-300">
            VERIDICA integrates{" "}
            <code className="text-cyan-300">abacusai/Smaug-AI-Image-Detector</code>{" "}
            (439M-parameter vision architecture derived from EmbeddingGemma-2,
            Apache 2.0) to evaluate visual artifacts and estimate whether an
            image is likely authentic or AI-generated.
          </p>
        </div>

        <div className="glass-card rounded-3xl p-6 space-y-3">
          <div className="flex items-center gap-3 text-violet-300">
            <Globe2 className="h-6 w-6" />
            <h2 className="font-heading text-lg font-bold text-white">
              Evidence-First News Verification
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-300">
            Claims and optional article URLs are validated (with SSRF
            protections), decomposed into verifiable statements, cross-checked
            against live web sources, and synthesized into transparent reports
            with clickable citations.
          </p>
        </div>

        <div className="glass-card rounded-3xl p-6 space-y-3">
          <div className="flex items-center gap-3 text-emerald-300">
            <FileCheck2 className="h-6 w-6" />
            <h2 className="font-heading text-lg font-bold text-white">
              Forensic PDF Reporting
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-300">
            Both modules generate structured, timestamped PDF reports using
            ReportLab—including embedded previews, confidence breakdowns,
            source credibility tiers, and scientific limitation disclaimers.
          </p>
        </div>

        <div className="glass-card rounded-3xl p-6 space-y-3">
          <div className="flex items-center gap-3 text-blue-300">
            <Database className="h-6 w-6" />
            <h2 className="font-heading text-lg font-bold text-white">
              Live Backend Diagnostics
            </h2>
          </div>
          <ul className="space-y-1.5 text-sm text-slate-300">
            <li>
              API Status:{" "}
              <strong className="text-white">
                {health ? health.status : "Disconnected"}
              </strong>
            </li>
            <li>
              SMAUG Detector:{" "}
              <strong className="text-white">
                {health
                  ? health.smaug_ready
                    ? "Loaded & Ready"
                    : health.smaug_status_message
                  : "Unknown"}
              </strong>
            </li>
            <li>
              Search Provider:{" "}
              <strong className="text-white">
                {health?.search_provider || "DuckDuckGo / Configured API"}
              </strong>
            </li>
            <li>
              Database:{" "}
              <strong className="text-white">
                {health?.database_status || "SQLite (PostgreSQL-ready)"}
              </strong>
            </li>
          </ul>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-5 flex items-start gap-3 text-xs sm:text-sm text-slate-300">
        <ShieldCheck className="h-5 w-5 shrink-0 text-cyan-400 mt-0.5" />
        <p>
          Uploaded images are processed in-memory/temporary files and deleted
          immediately after analysis unless persistent storage is explicitly
          enabled on the server.
        </p>
      </div>
    </div>
  );
}
