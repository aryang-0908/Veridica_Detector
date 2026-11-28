import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  animate,
} from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Cpu,
  Download,
  FileCheck2,
  FlaskConical,
  Globe2,
  Home,
  Image as ImageIcon,
  Loader2,
  Menu,
  Newspaper,
  Search,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useDropzone } from "react-dropzone";
import { CinematicIntro } from "./animations/CinematicIntro";
import {
  analyzeImage,
  downloadImageReport,
  downloadNewsReport,
  extractApiError,
  fetchHealthStatus,
  verifyNewsClaim,
} from "./services/api";
import type {
  HealthStatus,
  ImageAnalysisResult,
  NewsVerifyResult,
  SourceCredibilityItem,
} from "./types/veridica";

type WorkspacePage = "overview" | "image" | "news" | "methodology";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const CYCLING_PROMPTS = [
  "Paste a viral headline or factual claim to cross-check...",
  "Paste a breaking news article URL (https://...) to audit...",
  "Ask whether a scientific announcement or quote is verified...",
  "Launch visual AI image & 4x4 ELA manipulation inspection...",
];

const SAMPLE_CLAIMS: { label: string; claim: string }[] = [
  {
    label: "Space & Science",
    claim: "NASA launched the Europa Clipper spacecraft to study Jupiter's icy moon Europa.",
  },
  {
    label: "Economic Policy",
    claim: "Every European Union member state replaced the Euro with gold coins in 2025.",
  },
  {
    label: "Climate Record",
    claim: "2024 was recorded by Copernicus and NOAA as the warmest global year on instrumental record.",
  },
];

function AnimatedNumber({
  value,
  suffix = "",
  decimals = 1,
  className,
}: {
  value: number;
  suffix?: string;
  decimals?: number;
  className?: string;
}) {
  const mv = useMotionValue(0);
  const display = useTransform(mv, (v) => v.toFixed(decimals) + suffix);
  const [text, setText] = useState(`0${suffix}`);

  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.85, ease: EASE_OUT });
    const unsub = display.on("change", (v) => setText(v));
    return () => {
      controls.stop();
      unsub();
    };
  }, [value, mv, display]);

  return <span className={className}>{text}</span>;
}

function MultiStageLoader({ stages }: { stages: string[] }) {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1 < stages.length ? prev + 1 : prev));
    }, 1800);
    return () => window.clearInterval(timer);
  }, [stages.length]);

  return (
    <div className="py-12 flex flex-col items-center gap-4">
      <AnimatePresence mode="wait">
        <motion.p
          key={stages[stepIdx]}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.25, ease: EASE_OUT }}
          className="text-xs font-medium text-[#FFFFFF]"
        >
          {stages[stepIdx]}
        </motion.p>
      </AnimatePresence>
      <div className="h-1 w-64 overflow-hidden rounded-sm bg-[#121212] border border-[#262626]">
        <motion.div
          className="h-full w-1/2 bg-[#3B82F6]"
          initial={{ x: "-100%" }}
          animate={{ x: "200%" }}
          transition={{ duration: 1.15, ease: "linear", repeat: Infinity }}
        />
      </div>
      <div className="flex items-center gap-1.5">
        {stages.map((s, idx) => (
          <span
            key={s}
            className={`h-1 w-6 rounded-full transition-colors ${
              idx <= stepIdx ? "bg-[#3B82F6]" : "bg-[#262626]"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

function SignalMeter({
  label,
  value,
  accentColor = "#3B82F6",
  subtext,
}: {
  label: string;
  value: number;
  accentColor?: string;
  subtext?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-[#A3A3A3]">
          {label}
          {subtext ? <span className="ml-1.5 text-[#A3A3A3]/70">({subtext})</span> : null}
        </span>
        <span className="font-mono tabular-nums font-medium text-[#FFFFFF]">
          {clamped.toFixed(1)}%
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-sm bg-[#000000] border border-[#262626]">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${clamped}%` }}
          transition={{ duration: 0.65, ease: EASE_OUT }}
          className="h-full"
          style={{ backgroundColor: accentColor }}
        />
      </div>
    </div>
  );
}

function CopyButton({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures on non-HTTPS contexts
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 rounded border border-[#262626] bg-[#121212] px-2 py-0.5 font-mono text-[11px] text-[#A3A3A3] hover:border-[#3B82F6] hover:text-[#FFFFFF] transition-colors"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-[#3B82F6]" />
          <span className="text-[#3B82F6]">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          <span>{label || value}</span>
        </>
      )}
    </button>
  );
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function PageTransition({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

/* ============================================================
 *  INTERACTIVE QUICK INQUIRY BAR (Continues Search.mp4 motif)
 * ============================================================ */

function QuickInquiryBar({
  onDispatchNews,
  onOpenImage,
  compact = false,
}: {
  onDispatchNews: (input: string) => void;
  onOpenImage: () => void;
  compact?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [promptIdx, setPromptIdx] = useState(0);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPromptIdx((prev) => (prev + 1) % CYCLING_PROMPTS.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    onDispatchNews(trimmed);
    setQuery("");
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`group relative flex items-center gap-2 rounded-full border bg-[#0A0A0A] transition-all duration-200 ${
        focused
          ? "border-[#3B82F6] bg-[#0F0F0F]"
          : "border-[#262626] hover:border-[#404040]"
      } ${compact ? "px-3.5 py-1.5" : "px-4 py-2 sm:px-5 sm:py-2.5"}`}
    >
      <Search
        className={`shrink-0 transition-colors ${
          focused ? "text-[#3B82F6]" : "text-[#A3A3A3]"
        } ${compact ? "h-3.5 w-3.5" : "h-4 w-4"}`}
      />

      <div className="relative flex-1 min-w-0">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Quick verify claim or article URL"
          className={`w-full bg-transparent text-[#FFFFFF] focus:outline-none ${
            compact ? "text-xs" : "text-sm"
          }`}
        />
        {!query && (
          <div className="pointer-events-none absolute inset-0 flex items-center overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.span
                key={promptIdx}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
                className={`truncate text-[#A3A3A3]/75 ${compact ? "text-xs" : "text-sm"}`}
              >
                {CYCLING_PROMPTS[promptIdx]}
              </motion.span>
            </AnimatePresence>
          </div>
        )}
      </div>

      {!compact && (
        <button
          type="button"
          onClick={onOpenImage}
          className="hidden sm:inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#262626] bg-[#121212] px-3 py-1 text-xs font-medium text-[#FFFFFF] hover:border-[#3B82F6] transition-colors"
        >
          <ImageIcon className="h-3 w-3 text-[#3B82F6]" />
          <span>Scan Image</span>
        </button>
      )}

      <button
        type="submit"
        disabled={!query.trim()}
        className={`inline-flex shrink-0 items-center gap-1 rounded-full bg-[#3B82F6] font-semibold text-[#FFFFFF] hover:bg-[#2563EB] disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
          compact ? "px-2.5 py-1 text-[11px]" : "px-3.5 py-1.5 text-xs"
        }`}
      >
        <span>Verify</span>
        <ArrowRight className="h-3 w-3" />
      </button>
    </form>
  );
}

/* ============================================================
 *  3D PERSPECTIVE SPECIMEN CARD (Per figma-3d-transforms)
 * ============================================================ */

function HeroTiltCard({ health }: { health: HealthStatus | null }) {
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rotateX = useSpring(rawX, { stiffness: 180, damping: 24 });
  const rotateY = useSpring(rawY, { stiffness: 180, damping: 24 });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    // Positive rotateX tilts top edge back toward screen depth
    rawX.set(-py * 8);
    rawY.set(px * 9);
  };

  const handleMouseLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <div
      style={{ perspective: "1100px" }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative"
    >
      <motion.div
        style={{
          rotateX,
          rotateY,
          transformStyle: "preserve-3d",
        }}
        className="rounded border border-[#262626] bg-[#0A0A0A] overflow-hidden transition-colors hover:border-[#3B82F6]/60"
      >
        <div className="relative overflow-hidden">
          <img
            src="/hero-forensic-preview.png"
            alt="VERIDICA forensic inspection and claim verification dossier preview"
            className="w-full h-auto object-cover"
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#3B82F6]/70 to-transparent" />
        </div>
        <div
          style={{ transform: "translateZ(20px)" }}
          className="flex items-center justify-between border-t border-[#262626] bg-[#000000] px-4 py-2.5 text-xs text-[#A3A3A3]"
        >
          <span>Forensic Workbench Specimen</span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[#3B82F6]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                health?.smaug_ready ? "bg-[#3B82F6]" : "bg-[#EF4444]"
              }`}
            />
            {health?.smaug_ready ? "SMAUG READY" : "INITIALIZING"}
          </span>
        </div>
      </motion.div>
    </div>
  );
}

/* ============================================================
 *  248px PERSISTENT EDITORIAL SIDEBAR
 * ============================================================ */

const NAV_ITEMS: {
  id: WorkspacePage;
  label: string;
  icon: typeof Home;
}[] = [
  { id: "overview", label: "Overview", icon: Home },
  { id: "image", label: "AI Detection", icon: ImageIcon },
  { id: "news", label: "News Verification", icon: Newspaper },
  { id: "methodology", label: "Methodology", icon: FlaskConical },
];

function Sidebar({
  current,
  onNavigate,
  health,
  mobileOpen,
  onCloseMobile,
}: {
  current: WorkspacePage;
  onNavigate: (p: WorkspacePage) => void;
  health: HealthStatus | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const handleSelect = (p: WorkspacePage) => {
    onNavigate(p);
    onCloseMobile();
  };

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between bg-[#0A0A0A] border-r border-[#262626] p-4">
      <div>
        <div className="flex items-center justify-between px-2 pb-5 pt-1 border-b border-[#262626]">
          <button
            type="button"
            onClick={() => handleSelect("overview")}
            className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded"
          >
            <div className="font-editorial text-lg font-bold tracking-tight text-[#FFFFFF]">
              VERIDICA
            </div>
            <div className="text-[11px] text-[#A3A3A3]">
              Investigative Workbench
            </div>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden rounded p-1 text-[#A3A3A3] hover:text-[#FFFFFF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="mt-5 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = current === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelect(id)}
                className={`relative flex w-full items-center gap-3 rounded px-3 py-2 text-[13px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] ${
                  active
                    ? "text-[#FFFFFF]"
                    : "text-[#A3A3A3] hover:bg-[#121212]/50 hover:text-[#FFFFFF]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebarActiveRail"
                    transition={{ duration: 0.25, ease: EASE_OUT }}
                    className="absolute inset-0 rounded bg-[#121212] border-l-2 border-[#3B82F6]"
                  />
                )}
                <Icon
                  className={`relative z-10 h-4 w-4 shrink-0 ${
                    active ? "text-[#3B82F6]" : "text-[#A3A3A3]"
                  }`}
                />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#262626] pt-4">
        <div className="rounded border border-[#262626] bg-[#000000] p-3 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[#A3A3A3]">System</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#FFFFFF]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  health
                    ? health.smaug_ready
                      ? "bg-[#3B82F6]"
                      : "bg-[#EF4444]"
                    : "bg-[#EF4444]"
                }`}
              />
              {health ? "ONLINE" : "OFFLINE"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#A3A3A3]">Model</span>
            <span className="truncate font-mono text-[11px] text-[#FFFFFF]">
              {health?.smaug_model_id?.split("/").pop() || "Smaug-AI"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#A3A3A3]">Search</span>
            <span className="truncate font-mono text-[11px] text-[#FFFFFF]">
              {health?.search_provider?.split(" ")[0] || "Tavily"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-[248px] lg:shrink-0">
        <div className="sticky top-0 h-screen">{sidebarBody}</div>
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/75"
            />
            <motion.aside
              initial={{ x: -248 }}
              animate={{ x: 0 }}
              exit={{ x: -248 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              className="relative z-10 h-full w-[248px]"
            >
              {sidebarBody}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ============================================================
 *  OVERVIEW / LANDING PAGE
 * ============================================================ */

function OverviewPage({
  onNavigate,
  onQuickVerify,
  health,
}: {
  onNavigate: (p: WorkspacePage) => void;
  onQuickVerify: (input: string) => void;
  health: HealthStatus | null;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 space-y-12">
      {/* Unified Quick Verify Command Bar linking directly from Search.mp4 motif */}
      <section className="space-y-2.5">
        <QuickInquiryBar
          onDispatchNews={onQuickVerify}
          onOpenImage={() => onNavigate("image")}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#A3A3A3]">
          <span>
            Enter any news claim or article URL above to launch immediate source verification.
          </span>
          <span className="font-mono text-[#A3A3A3]/80">
            Supports images (Ctrl+V in Detection) & URLs
          </span>
        </div>
      </section>

      {/* Split Editorial Hero with 3D Interactive Specimen */}
      <section className="grid gap-10 lg:grid-cols-12 lg:items-center border-b border-[#262626] pb-12">
        <div className="lg:col-span-6">
          <h1 className="font-editorial text-4xl font-bold leading-[1.12] tracking-tight text-[#FFFFFF] sm:text-5xl">
            The truth is worth investigating.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#A3A3A3]">
            Analyze digital imagery with neural + ELA forensics, investigate
            news claims against live public records, and export audit-ready
            reports.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate("image")}
              className="inline-flex items-center gap-2 rounded bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#2563EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            >
              <span>Inspect an image</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("news")}
              className="inline-flex items-center gap-2 rounded border border-[#262626] bg-[#0A0A0A] px-5 py-2.5 text-sm font-medium text-[#FFFFFF] hover:border-[#3B82F6] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            >
              <span>Verify a news claim</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <HeroTiltCard health={health} />
        </div>
      </section>

      {/* Specification Sheet Layout */}
      <section className="space-y-4">
        <h2 className="font-editorial text-2xl font-semibold text-[#FFFFFF]">
          Investigative Capabilities
        </h2>

        <div className="overflow-hidden rounded border border-[#262626] bg-[#0A0A0A]">
          <div className="grid divide-y divide-[#262626] md:grid-cols-2 md:divide-x md:divide-y-0">
            <div className="p-6 flex flex-col justify-between space-y-6">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-editorial text-xl font-semibold text-[#FFFFFF]">
                    AI Image Detection
                  </h3>
                  <ImageIcon className="h-4 w-4 text-[#3B82F6]" />
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-[#A3A3A3]">
                  Evaluates uploaded imagery using the Smaug vision model and
                  4x4 spatial Error Level Analysis (ELA) to detect both full
                  synthesis and localized edits.
                </p>
                <dl className="mt-5 space-y-2 border-t border-[#262626] pt-4 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#A3A3A3]">Supported input</dt>
                    <dd className="font-mono text-[#FFFFFF]">
                      Drag & drop, upload, Ctrl+V paste
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#A3A3A3]">Confidence bounds</dt>
                    <dd className="font-mono text-[#FFFFFF]">1.2% to 98.8%</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#A3A3A3]">Export</dt>
                    <dd className="font-mono text-[#FFFFFF]">Forensic PDF</dd>
                  </div>
                </dl>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("image")}
                className="inline-flex w-full items-center justify-between rounded bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#2563EB] transition-colors"
              >
                <span>Open AI Detection</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="p-6 flex flex-col justify-between space-y-6 bg-[#121212]/40">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-editorial text-xl font-semibold text-[#FFFFFF]">
                    News Claim Verification
                  </h3>
                  <Newspaper className="h-4 w-4 text-[#3B82F6]" />
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-[#A3A3A3]">
                  Extracts central factual assertions from headlines or URLs,
                  retrieves live public sources, and maps supporting and
                  contradicting evidence with direct citations.
                </p>
                <dl className="mt-5 space-y-2 border-t border-[#262626] pt-4 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#A3A3A3]">Retrieval engine</dt>
                    <dd className="font-mono text-[#FFFFFF]">
                      {health?.search_provider || "Tavily / Web Search"}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#A3A3A3]">URL safety</dt>
                    <dd className="font-mono text-[#FFFFFF]">SSRF Protected</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#A3A3A3]">Export</dt>
                    <dd className="font-mono text-[#FFFFFF]">Evidence PDF</dd>
                  </div>
                </dl>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("news")}
                className="inline-flex w-full items-center justify-between rounded border border-[#3B82F6] bg-[#3B82F6]/15 px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3B82F6]/25 transition-colors"
              >
                <span>Open News Verification</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Transparency Bar */}
      <section className="grid gap-6 border-t border-[#262626] pt-8 md:grid-cols-12 items-start">
        <div className="md:col-span-4">
          <h2 className="font-editorial text-lg font-semibold text-[#FFFFFF]">
            Standard of Evidence
          </h2>
        </div>
        <div className="md:col-span-8 space-y-3 text-sm leading-relaxed text-[#A3A3A3]">
          <p>
            VERIDICA separates probabilistic machine learning signals from
            established fact. Image scores indicate statistical likelihood rather
            than conclusive authorship proof.
          </p>
          <div className="flex flex-wrap gap-6 pt-1 text-xs text-[#FFFFFF]">
            <span className="inline-flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-[#3B82F6]" />
              No fabricated citations
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Globe2 className="h-3.5 w-3.5 text-[#3B82F6]" />
              Live public source links
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileCheck2 className="h-3.5 w-3.5 text-[#3B82F6]" />
              Limitations on every PDF
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ============================================================
 *  AI DETECTION WORKSPACE
 * ============================================================ */

function ImageDetectionWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImageAnalysisResult | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelectFile = useCallback((selected: File) => {
    setError(null);
    setResult(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(selected);
    });
    setFile(selected);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPreviewDataUrl(reader.result);
    };
    reader.readAsDataURL(selected);
  }, []);

  // Support Ctrl+V clipboard image paste right inside Image Detection
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const pasted = item.getAsFile();
          if (pasted) {
            e.preventDefault();
            handleSelectFile(pasted);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleSelectFile]);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    accept: {
      "image/jpeg": [".jpg", ".jpeg"],
      "image/png": [".png"],
      "image/webp": [".webp"],
    },
    maxFiles: 1,
    maxSize: 15 * 1024 * 1024,
    noClick: Boolean(previewUrl),
    onDrop: (accepted) => {
      if (accepted[0]) handleSelectFile(accepted[0]);
    },
    onDropRejected: (rejections) => {
      const msg = rejections[0]?.errors[0]?.message || "Unsupported image file.";
      setError(msg);
    },
  });

  const handleAnalyze = async () => {
    if (!file || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await analyzeImage(file);
      setResult(res);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleExportPdf = async () => {
    if (!result || downloading) return;
    setDownloading(true);
    try {
      const blob = await downloadImageReport(result, previewDataUrl);
      triggerBlobDownload(
        blob,
        `VERIDICA_Image_Report_${result.analysis_id.slice(0, 8)}.pdf`
      );
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setDownloading(false);
    }
  };

  const handleClear = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setPreviewDataUrl(null);
    setResult(null);
    setError(null);
  };

  const statusColor =
    result?.classification === "LIKELY AI-GENERATED"
      ? "border-[#EF4444] bg-[#EF4444]/10 text-[#EF4444]"
      : result?.classification === "UNCERTAIN / INCONCLUSIVE"
      ? "border-[#FFFFFF]/40 bg-[#FFFFFF]/10 text-[#FFFFFF]"
      : "border-[#3B82F6] bg-[#3B82F6]/10 text-[#3B82F6]";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262626] pb-5">
        <div>
          <h1 className="font-editorial text-3xl font-bold text-[#FFFFFF]">
            AI Image Content Detection
          </h1>
          <p className="mt-1.5 text-sm text-[#A3A3A3]">
            Inspect uploaded or pasted imagery across global synthesis signals,
            4x4 ELA local patches, and compression residuals.
          </p>
        </div>
        <span className="font-mono text-[11px] text-[#A3A3A3]">
          Drag & drop or press Ctrl+V to paste image
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Specimen Pane */}
        <div className="lg:col-span-5 rounded border border-[#262626] bg-[#0A0A0A] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#FFFFFF]">
              Image Specimen
            </span>
            {previewUrl && (
              <button
                type="button"
                onClick={open}
                className="text-[11px] font-medium text-[#3B82F6] hover:underline"
              >
                Replace image
              </button>
            )}
          </div>

          <div {...getRootProps()}>
            <input {...getInputProps()} />
            {!previewUrl ? (
              <button
                type="button"
                onClick={open}
                className={`flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded border border-dashed px-4 text-center transition-colors ${
                  isDragActive
                    ? "border-[#3B82F6] bg-[#3B82F6]/10"
                    : "border-[#262626] bg-[#000000] hover:border-[#3B82F6]"
                }`}
              >
                <Upload className={`h-5 w-5 ${isDragActive ? "text-[#3B82F6]" : "text-[#A3A3A3]"}`} />
                <span className="text-sm font-medium text-[#FFFFFF]">
                  {isDragActive ? "Drop image to inspect" : "Select, drop, or Ctrl+V image"}
                </span>
                <span className="text-xs text-[#A3A3A3]">
                  JPG, PNG, WEBP up to 15 MB
                </span>
              </button>
            ) : (
              <div className="relative overflow-hidden rounded border border-[#262626] bg-[#000000]">
                <img
                  src={previewUrl}
                  alt={`Preview of ${file?.name || "uploaded image"}`}
                  className="aspect-[4/3] w-full object-contain"
                />

                {/* Real-time 4x4 optical ELA scan overlay when actively analyzing */}
                {loading && (
                  <div className="pointer-events-none absolute inset-0">
                    <div className="grid h-full w-full grid-cols-4 grid-rows-4">
                      {Array.from({ length: 16 }).map((_, i) => (
                        <div
                          key={i}
                          className="border border-[#3B82F6]/20"
                        />
                      ))}
                    </div>
                    <motion.div
                      initial={{ top: "0%" }}
                      animate={{ top: ["0%", "96%", "0%"] }}
                      transition={{ duration: 2.2, ease: "easeInOut", repeat: Infinity }}
                      className="absolute inset-x-0 h-0.5 bg-[#3B82F6] shadow-[0_0_12px_rgba(59,130,246,0.9)]"
                    />
                  </div>
                )}

                {!loading && (
                  <button
                    type="button"
                    onClick={handleClear}
                    aria-label="Remove selected image"
                    className="absolute right-2 top-2 rounded border border-[#262626] bg-[#000000]/95 p-1.5 text-[#FFFFFF] hover:border-[#EF4444]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {file && (
            <dl className="divide-y divide-[#262626] rounded border border-[#262626] bg-[#000000] px-3 text-xs">
              <div className="flex justify-between py-2 gap-3">
                <dt className="text-[#A3A3A3]">Filename</dt>
                <dd className="truncate font-mono text-[#FFFFFF]">{file.name}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[#A3A3A3]">File size</dt>
                <dd className="font-mono tabular-nums text-[#FFFFFF]">
                  {(file.size / 1024).toFixed(1)} KB
                </dd>
              </div>
            </dl>
          )}

          <button
            type="button"
            disabled={!file || loading}
            onClick={handleAnalyze}
            className="flex w-full items-center justify-center gap-2 rounded bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analyzing image...</span>
              </>
            ) : (
              <span>Analyze image</span>
            )}
          </button>

          {error && (
            <div
              role="alert"
              className="rounded border border-[#EF4444]/50 bg-[#EF4444]/10 p-3 text-xs text-[#EF4444]"
            >
              {error}
            </div>
          )}
        </div>

        {/* Right Analytical Readout */}
        <div className="lg:col-span-7 rounded border border-[#262626] bg-[#0A0A0A] p-5">
          <div className="flex items-center justify-between border-b border-[#262626] pb-3">
            <span className="text-xs font-semibold text-[#FFFFFF]">
              Analytical Readout
            </span>
            {result && (
              <button
                type="button"
                disabled={downloading}
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 rounded border border-[#262626] bg-[#121212] px-3 py-1 text-xs font-medium text-[#FFFFFF] hover:border-[#3B82F6] disabled:opacity-50"
              >
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5 text-[#3B82F6]" />
                )}
                <span>Download PDF Report</span>
              </button>
            )}
          </div>

          {!result && !loading && (
            <div className="py-16 text-center text-sm text-[#A3A3A3]">
              Upload or paste an image and click Analyze image to view forensic metrics.
            </div>
          )}

          {loading && (
            <MultiStageLoader
              stages={[
                "Validating binary & image dimensions",
                "Running global Smaug vision inference",
                "Inspecting 4x4 local patch residuals",
                "Computing Error Level Analysis map",
              ]}
            />
          )}

          {result && !loading && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: EASE_OUT }}
              className="mt-5 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#A3A3A3]">Classification</div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <div
                      className={`inline-flex rounded border px-3 py-1 text-xs font-semibold ${statusColor}`}
                    >
                      {result.classification}
                    </div>
                    {result.technical_details.localized_manipulation_flagged && (
                      <div className="inline-flex items-center gap-1 rounded border border-[#EF4444]/60 bg-[#EF4444]/10 px-2.5 py-1 text-[11px] font-medium text-[#EF4444]">
                        <ShieldAlert className="h-3 w-3" />
                        <span>Localized edit flagged</span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#A3A3A3]">Model Confidence</div>
                  <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#FFFFFF]">
                    <AnimatedNumber
                      value={result.confidence_score}
                      suffix="%"
                      decimals={1}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3.5 rounded border border-[#262626] bg-[#121212] p-4">
                <SignalMeter
                  label="Global SMAUG Signal"
                  value={
                    result.technical_details.global_ai_probability ??
                    result.ai_generated_probability ??
                    0
                  }
                  accentColor="#3B82F6"
                />
                <SignalMeter
                  label="Peak Local Patch Signal"
                  subtext={`${result.technical_details.patches_analyzed ?? 1} crops`}
                  value={
                    result.technical_details.peak_patch_ai_probability ??
                    result.ai_generated_probability ??
                    0
                  }
                  accentColor="#EF4444"
                />
                <SignalMeter
                  label="Spatial ELA Anomaly"
                  value={result.technical_details.ela_anomaly_score ?? 0}
                  accentColor="#FFFFFF"
                />
              </div>

              <div className="space-y-2 text-sm leading-relaxed text-[#A3A3A3]">
                <p className="text-[#FFFFFF]">{result.authenticity_assessment}</p>
                <p>{result.detection_explanation}</p>
              </div>

              {/* Forensic Metadata & Fingerprint Strip */}
              <div className="grid grid-cols-2 gap-3 rounded border border-[#262626] bg-[#000000] p-3.5 text-xs sm:grid-cols-4">
                <div>
                  <div className="text-[#A3A3A3]">Resolution</div>
                  <div className="mt-0.5 font-mono text-[#FFFFFF]">
                    {result.technical_details.width}x{result.technical_details.height}
                  </div>
                </div>
                <div>
                  <div className="text-[#A3A3A3]">Format</div>
                  <div className="mt-0.5 font-mono text-[#FFFFFF]">
                    {result.technical_details.format} ({result.technical_details.color_mode})
                  </div>
                </div>
                <div>
                  <div className="text-[#A3A3A3]">Inference</div>
                  <div className="mt-0.5 font-mono text-[#FFFFFF]">
                    {result.technical_details.inference_time_ms.toFixed(0)} ms
                  </div>
                </div>
                <div>
                  <div className="text-[#A3A3A3]">SHA-256</div>
                  <div className="mt-0.5">
                    <CopyButton value={result.technical_details.sha256_prefix} />
                  </div>
                </div>
              </div>

              <div className="rounded border border-[#EF4444]/40 bg-[#EF4444]/10 p-3.5 text-xs leading-relaxed text-[#FFFFFF]">
                <strong className="text-[#EF4444]">Model Limitations:</strong>{" "}
                {result.limitations_notice}
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
 *  NEWS VERIFICATION WORKSPACE
 * ============================================================ */

function verdictBadgeStyle(verdict: NewsVerifyResult["verdict"]): string {
  if (verdict === "VERIFIED" || verdict === "MOSTLY TRUE") {
    return "border-[#3B82F6] bg-[#3B82F6]/10 text-[#3B82F6]";
  }
  if (verdict === "FALSE" || verdict === "MISLEADING") {
    return "border-[#EF4444] bg-[#EF4444]/10 text-[#EF4444]";
  }
  return "border-[#FFFFFF]/40 bg-[#FFFFFF]/10 text-[#FFFFFF]";
}

type StanceFilter = "all" | SourceCredibilityItem["stance"];

function NewsVerificationWorkspace({
  queuedQuery,
  onConsumeQueuedQuery,
}: {
  queuedQuery: string | null;
  onConsumeQueuedQuery: () => void;
}) {
  const [claim, setClaim] = useState("");
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NewsVerifyResult | null>(null);
  const [stanceFilter, setStanceFilter] = useState<StanceFilter>("all");

  const canSubmit = !loading && (claim.trim().length > 0 || url.trim().length > 0);

  const runVerification = useCallback(
    async (nextClaim?: string, nextUrl?: string) => {
      const c = (nextClaim ?? claim).trim();
      const u = (nextUrl ?? url).trim();
      if (!c && !u) return;

      setLoading(true);
      setError(null);
      setStanceFilter("all");
      try {
        const res = await verifyNewsClaim({
          claim: c || undefined,
          url: u || undefined,
        });
        setResult(res);
      } catch (err) {
        setError(extractApiError(err));
      } finally {
        setLoading(false);
      }
    },
    [claim, url]
  );

  // Auto-dispatch if user submitted via QuickInquiryBar on Overview/Header
  useEffect(() => {
    if (!queuedQuery) return;
    const isUrl = /^https?:\/\//i.test(queuedQuery.trim());
    if (isUrl) {
      setUrl(queuedQuery.trim());
      setClaim("");
      runVerification("", queuedQuery.trim());
    } else {
      setClaim(queuedQuery.trim());
      setUrl("");
      runVerification(queuedQuery.trim(), "");
    }
    onConsumeQueuedQuery();
  }, [queuedQuery, onConsumeQueuedQuery, runVerification]);

  const handleExportPdf = async () => {
    if (!result || downloading) return;
    setDownloading(true);
    try {
      const blob = await downloadNewsReport(result);
      triggerBlobDownload(
        blob,
        `VERIDICA_News_Report_${result.verification_id.slice(0, 8)}.pdf`
      );
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setDownloading(false);
    }
  };

  const filteredSources = useMemo(() => {
    if (!result) return [];
    if (stanceFilter === "all") return result.sources;
    return result.sources.filter((s) => s.stance === stanceFilter);
  }, [result, stanceFilter]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 space-y-6">
      <div className="border-b border-[#262626] pb-5">
        <h1 className="font-editorial text-3xl font-bold text-[#FFFFFF]">
          News Claim Verification
        </h1>
        <p className="mt-1.5 text-sm text-[#A3A3A3]">
          Retrieve live public sources, cross-examine supporting and
          contradicting findings, and export a cited investigation report.
        </p>
      </div>

      {/* Submission Desk */}
      <div className="rounded border border-[#262626] bg-[#0A0A0A] p-5 space-y-4">
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between">
              <label
                htmlFor="veridica-claim-input"
                className="block text-xs font-semibold text-[#FFFFFF]"
              >
                Claim or Headline
              </label>
              <span className="font-mono text-[11px] text-[#A3A3A3]">
                Ctrl+Enter to submit
              </span>
            </div>
            <textarea
              id="veridica-claim-input"
              rows={3}
              value={claim}
              onChange={(e) => setClaim(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && canSubmit) {
                  e.preventDefault();
                  runVerification();
                }
              }}
              placeholder="Enter a news claim or statement to verify..."
              className="mt-2 w-full rounded border border-[#262626] bg-[#000000] px-3.5 py-2.5 text-sm text-[#FFFFFF] placeholder:text-[#A3A3A3]/60 focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            <div>
              <label
                htmlFor="veridica-url-input"
                className="block text-xs font-semibold text-[#FFFFFF]"
              >
                Article URL (optional)
              </label>
              <input
                id="veridica-url-input"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && canSubmit) {
                    e.preventDefault();
                    runVerification();
                  }
                }}
                placeholder="https://..."
                className="mt-2 w-full rounded border border-[#262626] bg-[#000000] px-3.5 py-2.5 font-mono text-xs text-[#FFFFFF] placeholder:text-[#A3A3A3]/60 focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div className="flex gap-2">
              {(claim || url || result) && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setClaim("");
                    setUrl("");
                    setResult(null);
                    setError(null);
                  }}
                  className="rounded border border-[#262626] bg-[#121212] px-3.5 py-2.5 text-xs font-medium text-[#A3A3A3] hover:border-[#EF4444] hover:text-[#FFFFFF] transition-colors"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                disabled={!canSubmit}
                onClick={() => runVerification()}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40 transition-colors"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Investigating sources...</span>
                  </>
                ) : (
                  <span>Verify claim</span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Sample quick-test claims for frictionless evaluation */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#262626] pt-3.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A3A3A3]">
            <Sparkles className="h-3 w-3 text-[#3B82F6]" />
            Sample claims:
          </span>
          {SAMPLE_CLAIMS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              disabled={loading}
              onClick={() => {
                setClaim(sample.claim);
                setUrl("");
                runVerification(sample.claim, "");
              }}
              className="rounded-full border border-[#262626] bg-[#000000] px-3 py-1 text-[11px] text-[#FFFFFF] hover:border-[#3B82F6] hover:bg-[#121212] disabled:opacity-50 transition-colors"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="rounded border border-[#EF4444]/50 bg-[#EF4444]/10 p-3 text-xs text-[#EF4444]"
          >
            {error}
          </div>
        )}
      </div>

      {loading && (
        <div className="rounded border border-[#262626] bg-[#0A0A0A] p-6">
          <MultiStageLoader
            stages={[
              "Validating claim & sanitizing optional URL",
              "Querying public news registries & indices",
              "Cross-referencing supporting & contradicting reports",
              "Compiling cited verification ledger",
            ]}
          />
        </div>
      )}

      {result && !loading && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE_OUT }}
          className="rounded border border-[#262626] bg-[#0A0A0A] p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#262626] pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`rounded border px-3 py-1 text-xs font-semibold ${verdictBadgeStyle(
                  result.verdict
                )}`}
              >
                {result.verdict}
              </span>
              <span className="font-mono text-xs text-[#A3A3A3]">
                Verified {new Date(result.verified_at).toLocaleString()}
              </span>
              <CopyButton value={result.verification_id.slice(0, 8)} label={`ID ${result.verification_id.slice(0, 8)}`} />
            </div>

            <button
              type="button"
              disabled={downloading}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded border border-[#262626] bg-[#121212] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] hover:border-[#3B82F6] disabled:opacity-50"
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5 text-[#3B82F6]" />
              )}
              <span>Download PDF Report</span>
            </button>
          </div>

          <div>
            {result.extracted_article_title && (
              <div className="mb-1.5 font-mono text-xs text-[#3B82F6]">
                Extracted Headline: {result.extracted_article_title}
              </div>
            )}
            <h2 className="font-editorial text-2xl font-semibold text-[#FFFFFF]">
              {result.submitted_claim}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#A3A3A3]">
              {result.claim_summary}
            </p>
          </div>

          {/* Detailed Structured Fact Analysis */}
          {result.detailed_analysis && (
            <div className="grid gap-4 rounded border border-[#262626] bg-[#000000] p-4 md:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold text-[#FFFFFF]">
                  What the Claim Asserts
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#A3A3A3]">
                  {result.detailed_analysis.what_claim_says}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#3B82F6]">
                  What Retrieved Evidence Establishes
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#FFFFFF]">
                  {result.detailed_analysis.what_evidence_establishes}
                </p>
              </div>
              {result.detailed_analysis.missing_context?.length > 0 && (
                <div className="md:col-span-2 border-t border-[#262626] pt-3">
                  <h3 className="text-xs font-semibold text-[#A3A3A3]">
                    Missing Context
                  </h3>
                  <ul className="mt-1.5 space-y-1 text-xs text-[#FFFFFF] list-disc list-inside">
                    {result.detailed_analysis.missing_context.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded border border-[#262626] bg-[#121212] p-4">
              <h3 className="text-xs font-semibold text-[#3B82F6]">
                Supporting Evidence
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#FFFFFF] list-disc list-inside">
                {result.supporting_evidence.length > 0 ? (
                  result.supporting_evidence.map((ev, i) => <li key={i}>{ev}</li>)
                ) : (
                  <li className="list-none text-[#A3A3A3]">
                    No supporting evidence retrieved.
                  </li>
                )}
              </ul>
            </div>

            <div className="rounded border border-[#262626] bg-[#121212] p-4">
              <h3 className="text-xs font-semibold text-[#EF4444]">
                Contradicting Evidence
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#FFFFFF] list-disc list-inside">
                {result.contradictory_evidence.length > 0 ? (
                  result.contradictory_evidence.map((ev, i) => <li key={i}>{ev}</li>)
                ) : (
                  <li className="list-none text-[#A3A3A3]">
                    No contradicting evidence retrieved.
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* Filterable Evidence Ledger */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#FFFFFF]">
                Retrieved Sources ({filteredSources.length} of {result.sources.length})
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {(["all", "supports", "contradicts", "contextualizes"] as StanceFilter[]).map(
                  (filter) => (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setStanceFilter(filter)}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize transition-colors ${
                        stanceFilter === filter
                          ? "border-[#3B82F6] bg-[#3B82F6] text-[#FFFFFF]"
                          : "border-[#262626] bg-[#000000] text-[#A3A3A3] hover:text-[#FFFFFF]"
                      }`}
                    >
                      {filter}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="divide-y divide-[#262626] rounded border border-[#262626] bg-[#000000]">
              {filteredSources.length > 0 ? (
                filteredSources.map((src, i) => (
                  <div key={`${src.url}-${i}`} className="p-4 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#3B82F6]">
                        {src.source_name} ({src.credibility_tier})
                      </span>
                      <span
                        className={`font-mono uppercase text-[11px] ${
                          src.stance === "contradicts"
                            ? "text-[#EF4444]"
                            : src.stance === "supports"
                            ? "text-[#3B82F6]"
                            : "text-[#A3A3A3]"
                        }`}
                      >
                        {src.stance}
                      </span>
                    </div>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#FFFFFF] hover:text-[#3B82F6]"
                    >
                      <span>{src.article_title}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                    </a>
                    {src.publication_date && (
                      <div className="text-[11px] font-mono text-[#A3A3A3]">
                        Published: {src.publication_date}
                      </div>
                    )}
                    <p className="text-xs leading-relaxed text-[#A3A3A3]">
                      {src.excerpt}
                    </p>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-xs text-[#A3A3A3]">
                  No retrieved sources match the selected stance filter.
                </div>
              )}
            </div>
          </div>

          <div className="rounded border border-[#262626] bg-[#121212] p-4">
            <h3 className="text-xs font-semibold text-[#FFFFFF]">
              Final Conclusion
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#FFFFFF]">
              {result.final_conclusion}
            </p>
          </div>
        </motion.div>
      )}
    </div>
  );
}

/* ============================================================
 *  METHODOLOGY WORKSPACE
 * ============================================================ */

function MethodologyWorkspace() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-8 space-y-6">
      <div className="border-b border-[#262626] pb-5">
        <h1 className="font-editorial text-3xl font-bold text-[#FFFFFF]">
          Investigation Methodology
        </h1>
        <p className="mt-1.5 text-sm text-[#A3A3A3]">
          VERIDICA is designed around transparent evidence collection and
          explicit uncertainty disclosure.
        </p>
      </div>

      <div className="divide-y divide-[#262626] rounded border border-[#262626] bg-[#0A0A0A]">
        <div className="p-5">
          <h2 className="font-editorial text-lg font-semibold text-[#FFFFFF]">
            Probabilistic Image Forensics
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#A3A3A3]">
            Images are inspected using the Smaug vision model combined with 4x4
            spatial Error Level Analysis (ELA). Confidence scores are calibrated
            between 1.2% and 98.8% because no neural detector is infallible on
            real-world photography.
          </p>
        </div>

        <div className="p-5">
          <h2 className="font-editorial text-lg font-semibold text-[#FFFFFF]">
            Source-Grounded Claim Verification
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#A3A3A3]">
            Claims and optional URLs are checked with SSRF protections, searched
            against live web sources, and evaluated strictly from retrieved
            documents. Absence of evidence is classified as Insufficient Evidence
            or Unverified rather than False.
          </p>
        </div>

        <div className="p-5">
          <h2 className="font-editorial text-lg font-semibold text-[#FFFFFF]">
            Audit-Ready PDF Exports
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#A3A3A3]">
            Every investigation can be exported as a timestamped ReportLab PDF
            containing the submitted input, model/source telemetry, and model
            limitations.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
 *  ROOT APPLICATION SHELL
 * ============================================================ */

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [page, setPage] = useState<WorkspacePage>("overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [queuedNewsQuery, setQueuedNewsQuery] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const load = () => {
      fetchHealthStatus()
        .then((res) => {
          if (mounted) setHealth(res);
        })
        .catch(() => {
          if (mounted) setHealth(null);
        });
    };
    load();
    const timer = window.setInterval(load, 30000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, []);

  const handleQuickVerify = useCallback((input: string) => {
    setQueuedNewsQuery(input);
    setPage("news");
  }, []);

  return (
    <div className="min-h-screen bg-[#000000] text-[#FFFFFF]">
      <AnimatePresence>
        {showIntro && <CinematicIntro onComplete={() => setShowIntro(false)} />}
      </AnimatePresence>

      {!showIntro && (
        <div className="flex min-h-screen">
          <Sidebar
            current={page}
            onNavigate={setPage}
            health={health}
            mobileOpen={mobileOpen}
            onCloseMobile={() => setMobileOpen(false)}
          />

          <div className="flex flex-1 flex-col min-w-0">
            {/* Persistent Top Utility Header (Desktop + Mobile) */}
            <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#262626] bg-[#000000]/95 backdrop-blur px-4 py-2.5 sm:px-8">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open navigation"
                  className="lg:hidden rounded border border-[#262626] bg-[#0A0A0A] p-1.5 text-[#FFFFFF]"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <span className="font-editorial text-sm font-bold text-[#FFFFFF] lg:hidden">
                  VERIDICA
                </span>
                <span className="hidden lg:inline font-mono text-xs text-[#A3A3A3]">
                  WORKSPACE /{" "}
                  <strong className="font-medium text-[#FFFFFF]">
                    {NAV_ITEMS.find((n) => n.id === page)?.label.toUpperCase()}
                  </strong>
                </span>
              </div>

              {page !== "overview" && (
                <div className="hidden md:block w-full max-w-md">
                  <QuickInquiryBar
                    compact
                    onDispatchNews={handleQuickVerify}
                    onOpenImage={() => setPage("image")}
                  />
                </div>
              )}

              <div className="flex items-center gap-2 text-xs">
                <span
                  className={`h-2 w-2 rounded-full ${
                    health?.smaug_ready ? "bg-[#3B82F6]" : "bg-[#EF4444]"
                  }`}
                />
                <span className="hidden sm:inline font-mono text-[11px] text-[#A3A3A3]">
                  {health ? "API CONNECTED" : "OFFLINE"}
                </span>
              </div>
            </header>

            <main className="flex-1">
              <AnimatePresence mode="wait">
                <PageTransition key={page}>
                  {page === "overview" && (
                    <OverviewPage
                      onNavigate={setPage}
                      onQuickVerify={handleQuickVerify}
                      health={health}
                    />
                  )}
                  {page === "image" && <ImageDetectionWorkspace />}
                  {page === "news" && (
                    <NewsVerificationWorkspace
                      queuedQuery={queuedNewsQuery}
                      onConsumeQueuedQuery={() => setQueuedNewsQuery(null)}
                    />
                  )}
                  {page === "methodology" && <MethodologyWorkspace />}
                </PageTransition>
              </AnimatePresence>
            </main>
          </div>
        </div>
      )}
    </div>
  );
}
