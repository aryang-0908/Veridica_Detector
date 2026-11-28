import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  animate,
} from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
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
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
} from "./types/veridica";

type WorkspacePage = "overview" | "image" | "news" | "methodology";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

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

function LoadingStageBar({ label }: { label: string }) {
  return (
    <div className="py-14 flex flex-col items-center gap-3">
      <p className="text-xs font-medium text-[#9BAAB5]">{label}</p>
      <div className="h-1 w-56 overflow-hidden rounded-sm bg-[#1B2936]">
        <motion.div
          className="h-full w-1/2 bg-[#36D6C3]"
          initial={{ x: "-100%" }}
          animate={{ x: "200%" }}
          transition={{ duration: 1.15, ease: "linear", repeat: Infinity }}
        />
      </div>
    </div>
  );
}

function SignalMeter({
  label,
  value,
  accentColor = "#36D6C3",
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
        <span className="text-[#9BAAB5]">
          {label}
          {subtext ? <span className="ml-1.5 text-[#9BAAB5]/70">({subtext})</span> : null}
        </span>
        <span className="font-mono tabular-nums font-medium text-[#F3F5F4]">
          {clamped.toFixed(1)}%
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-sm bg-[#0B1118] border border-[#293A48]">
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
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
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
    <div className="flex h-full flex-col justify-between bg-[#131E29] border-r border-[#293A48] p-4">
      <div>
        <div className="flex items-center justify-between px-2 pb-5 pt-1 border-b border-[#293A48]">
          <button
            type="button"
            onClick={() => handleSelect("overview")}
            className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#36D6C3] rounded"
          >
            <div className="font-editorial text-lg font-bold tracking-tight text-[#F3F5F4]">
              VERIDICA
            </div>
            <div className="text-[11px] text-[#9BAAB5]">
              Investigative Workbench
            </div>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden rounded p-1 text-[#9BAAB5] hover:text-[#F3F5F4]"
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
                className={`flex w-full items-center gap-3 rounded px-3 py-2 text-[13px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#36D6C3] ${
                  active
                    ? "bg-[#1B2936] text-[#F3F5F4] border-l-2 border-[#36D6C3]"
                    : "text-[#9BAAB5] hover:bg-[#1B2936]/50 hover:text-[#F3F5F4]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-[#36D6C3]" : "text-[#9BAAB5]"
                  }`}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#293A48] pt-4">
        <div className="rounded border border-[#293A48] bg-[#0B1118] p-3 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[#9BAAB5]">System</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#F3F5F4]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  health
                    ? health.smaug_ready
                      ? "bg-[#34C78A]"
                      : "bg-[#F1B95B]"
                    : "bg-[#F16F76]"
                }`}
              />
              {health ? "ONLINE" : "OFFLINE"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#9BAAB5]">Model</span>
            <span className="truncate font-mono text-[11px] text-[#F3F5F4]">
              {health?.smaug_model_id?.split("/").pop() || "Smaug-AI"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#9BAAB5]">Search</span>
            <span className="truncate font-mono text-[11px] text-[#F3F5F4]">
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
              className="fixed inset-0 bg-black/60"
            />
            <motion.aside
              initial={{ x: -248 }}
              animate={{ x: 0 }}
              exit={{ x: -248 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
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
 *  OVERVIEW / LANDING PAGE (Asymmetric Editorial Layout)
 * ============================================================ */

function OverviewPage({
  onNavigate,
  health,
}: {
  onNavigate: (p: WorkspacePage) => void;
  health: HealthStatus | null;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 space-y-14">
      {/* Split Editorial Hero with Real Visual Specimen */}
      <section className="grid gap-10 lg:grid-cols-12 lg:items-center border-b border-[#293A48] pb-12">
        <div className="lg:col-span-6">
          <h1 className="font-editorial text-4xl font-bold leading-[1.12] tracking-tight text-[#F3F5F4] sm:text-5xl">
            The truth is worth investigating.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#9BAAB5]">
            Analyze digital content, investigate news claims, and uncover the
            evidence behind the information you encounter.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate("image")}
              className="inline-flex items-center gap-2 rounded bg-[#36D6C3] px-5 py-2.5 text-sm font-semibold text-[#0B1118] hover:bg-[#2ec2b0] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#36D6C3]"
            >
              <span>Start investigating</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("methodology")}
              className="inline-flex items-center gap-2 rounded border border-[#293A48] bg-[#131E29] px-5 py-2.5 text-sm font-medium text-[#F3F5F4] hover:border-[#568BFF] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#568BFF]"
            >
              <span>Explore how it works</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded border border-[#293A48] bg-[#131E29]">
            <img
              src="/hero-forensic-preview.png"
              alt="VERIDICA forensic inspection and claim verification dossier preview"
              className="w-full h-auto object-cover"
            />
            <div className="flex items-center justify-between border-t border-[#293A48] bg-[#0B1118] px-4 py-2.5 text-xs text-[#9BAAB5]">
              <span>Forensic Workbench Preview</span>
              <span className="font-mono text-[#36D6C3]">
                {health?.smaug_ready ? "SMAUG READY" : "INITIALIZING"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Specification Sheet Layout (Distinct from generic identical cards) */}
      <section className="space-y-4">
        <h2 className="font-editorial text-2xl font-semibold text-[#F3F5F4]">
          Investigative Capabilities
        </h2>

        <div className="overflow-hidden rounded border border-[#293A48] bg-[#131E29]">
          <div className="grid divide-y divide-[#293A48] md:grid-cols-2 md:divide-x md:divide-y-0">
            {/* Left Instrument */}
            <div className="p-6 flex flex-col justify-between space-y-6">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-editorial text-xl font-semibold text-[#F3F5F4]">
                    AI Image Detection
                  </h3>
                  <ImageIcon className="h-4 w-4 text-[#36D6C3]" />
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-[#9BAAB5]">
                  Evaluates uploaded imagery using the Smaug vision model and
                  4x4 spatial Error Level Analysis (ELA) to detect both full
                  synthesis and localized edits.
                </p>
                <dl className="mt-5 space-y-2 border-t border-[#293A48] pt-4 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#9BAAB5]">Supported formats</dt>
                    <dd className="font-mono text-[#F3F5F4]">JPG, PNG, WEBP</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#9BAAB5]">Confidence bounds</dt>
                    <dd className="font-mono text-[#F3F5F4]">1.2% to 98.8%</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#9BAAB5]">Export</dt>
                    <dd className="font-mono text-[#F3F5F4]">Forensic PDF</dd>
                  </div>
                </dl>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("image")}
                className="inline-flex w-full items-center justify-between rounded bg-[#36D6C3] px-4 py-2 text-xs font-semibold text-[#0B1118] hover:bg-[#2ec2b0] transition-colors"
              >
                <span>Open AI Detection</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Right Instrument */}
            <div className="p-6 flex flex-col justify-between space-y-6 bg-[#1B2936]/40">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-editorial text-xl font-semibold text-[#F3F5F4]">
                    News Claim Verification
                  </h3>
                  <Newspaper className="h-4 w-4 text-[#568BFF]" />
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-[#9BAAB5]">
                  Extracts central factual assertions from headlines or URLs,
                  retrieves live public sources, and maps supporting and
                  contradicting evidence with direct citations.
                </p>
                <dl className="mt-5 space-y-2 border-t border-[#293A48] pt-4 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#9BAAB5]">Retrieval engine</dt>
                    <dd className="font-mono text-[#F3F5F4]">
                      {health?.search_provider || "Tavily / Web Search"}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#9BAAB5]">URL safety</dt>
                    <dd className="font-mono text-[#F3F5F4]">SSRF Protected</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#9BAAB5]">Export</dt>
                    <dd className="font-mono text-[#F3F5F4]">Evidence PDF</dd>
                  </div>
                </dl>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("news")}
                className="inline-flex w-full items-center justify-between rounded border border-[#568BFF] bg-[#568BFF]/15 px-4 py-2 text-xs font-semibold text-[#F3F5F4] hover:bg-[#568BFF]/25 transition-colors"
              >
                <span>Open News Verification</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Transparency Bar */}
      <section className="grid gap-6 border-t border-[#293A48] pt-8 md:grid-cols-12 items-start">
        <div className="md:col-span-4">
          <h2 className="font-editorial text-lg font-semibold text-[#F3F5F4]">
            Standard of Evidence
          </h2>
        </div>
        <div className="md:col-span-8 space-y-3 text-sm leading-relaxed text-[#9BAAB5]">
          <p>
            VERIDICA separates probabilistic machine learning signals from
            established fact. Image scores indicate statistical likelihood rather
            than conclusive authorship proof.
          </p>
          <div className="flex flex-wrap gap-6 pt-1 text-xs text-[#F3F5F4]">
            <span className="inline-flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-[#36D6C3]" />
              No fabricated citations
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Globe2 className="h-3.5 w-3.5 text-[#568BFF]" />
              Live public source links
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileCheck2 className="h-3.5 w-3.5 text-[#34C78A]" />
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
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelectFile = (selected: File) => {
    setError(null);
    setResult(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPreviewDataUrl(reader.result);
    };
    reader.readAsDataURL(selected);
  };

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
      ? "border-[#F16F76] bg-[#F16F76]/10 text-[#F16F76]"
      : result?.classification === "UNCERTAIN / INCONCLUSIVE"
      ? "border-[#F1B95B] bg-[#F1B95B]/10 text-[#F1B95B]"
      : "border-[#34C78A] bg-[#34C78A]/10 text-[#34C78A]";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 space-y-6">
      <div className="border-b border-[#293A48] pb-5">
        <h1 className="font-editorial text-3xl font-bold text-[#F3F5F4]">
          AI Image Content Detection
        </h1>
        <p className="mt-1.5 text-sm text-[#9BAAB5]">
          Inspect uploaded imagery across global synthesis signals, ELA-guided
          local regions, and compression consistency.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Specimen Pane */}
        <div className="lg:col-span-5 rounded border border-[#293A48] bg-[#131E29] p-5 space-y-4">
          <div className="text-xs font-semibold text-[#F3F5F4]">
            Image Specimen
          </div>

          {!previewUrl ? (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded border border-dashed border-[#293A48] bg-[#0B1118] px-4 text-center hover:border-[#36D6C3] transition-colors"
            >
              <Upload className="h-5 w-5 text-[#9BAAB5]" />
              <span className="text-sm font-medium text-[#F3F5F4]">
                Select image file
              </span>
              <span className="text-xs text-[#9BAAB5]">
                JPG, PNG, WEBP up to 15 MB
              </span>
            </button>
          ) : (
            <div className="relative">
              <img
                src={previewUrl}
                alt={`Preview of ${file?.name || "uploaded image"}`}
                className="aspect-[4/3] w-full rounded border border-[#293A48] bg-[#0B1118] object-contain"
              />
              <button
                type="button"
                onClick={handleClear}
                aria-label="Remove selected image"
                className="absolute right-2 top-2 rounded border border-[#293A48] bg-[#0B1118]/95 p-1.5 text-[#F3F5F4] hover:border-[#F16F76]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files?.[0];
              if (selected) handleSelectFile(selected);
            }}
          />

          {file && (
            <dl className="divide-y divide-[#293A48] rounded border border-[#293A48] bg-[#0B1118] px-3 text-xs">
              <div className="flex justify-between py-2 gap-3">
                <dt className="text-[#9BAAB5]">Filename</dt>
                <dd className="truncate font-mono text-[#F3F5F4]">{file.name}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[#9BAAB5]">File size</dt>
                <dd className="font-mono tabular-nums text-[#F3F5F4]">
                  {(file.size / 1024).toFixed(1)} KB
                </dd>
              </div>
            </dl>
          )}

          <button
            type="button"
            disabled={!file || loading}
            onClick={handleAnalyze}
            className="flex w-full items-center justify-center gap-2 rounded bg-[#36D6C3] px-4 py-2.5 text-sm font-semibold text-[#0B1118] hover:bg-[#2ec2b0] disabled:cursor-not-allowed disabled:opacity-40 transition-colors"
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
              className="rounded border border-[#F16F76]/50 bg-[#F16F76]/10 p-3 text-xs text-[#F16F76]"
            >
              {error}
            </div>
          )}
        </div>

        {/* Right Analytical Readout */}
        <div className="lg:col-span-7 rounded border border-[#293A48] bg-[#131E29] p-5">
          <div className="flex items-center justify-between border-b border-[#293A48] pb-3">
            <span className="text-xs font-semibold text-[#F3F5F4]">
              Analytical Readout
            </span>
            {result && (
              <button
                type="button"
                disabled={downloading}
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 rounded border border-[#293A48] bg-[#1B2936] px-3 py-1 text-xs font-medium text-[#F3F5F4] hover:border-[#36D6C3] disabled:opacity-50"
              >
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5 text-[#36D6C3]" />
                )}
                <span>Download PDF Report</span>
              </button>
            )}
          </div>

          {!result && !loading && (
            <div className="py-16 text-center text-sm text-[#9BAAB5]">
              Upload an image and click Analyze image to view forensic metrics.
            </div>
          )}

          {loading && (
            <LoadingStageBar label="Running Smaug vision model and ELA inspection" />
          )}

          {result && (
            <div className="mt-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#9BAAB5]">Classification</div>
                  <div
                    className={`mt-1.5 inline-flex rounded border px-3 py-1 text-xs font-semibold ${statusColor}`}
                  >
                    {result.classification}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#9BAAB5]">Model Confidence</div>
                  <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#F3F5F4]">
                    <AnimatedNumber
                      value={result.confidence_score}
                      suffix="%"
                      decimals={1}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3.5 rounded border border-[#293A48] bg-[#1B2936] p-4">
                <SignalMeter
                  label="Global SMAUG Signal"
                  value={
                    result.technical_details.global_ai_probability ??
                    result.ai_generated_probability ??
                    0
                  }
                  accentColor="#36D6C3"
                />
                <SignalMeter
                  label="Peak Local Patch Signal"
                  subtext={`${result.technical_details.patches_analyzed ?? 1} crops`}
                  value={
                    result.technical_details.peak_patch_ai_probability ??
                    result.ai_generated_probability ??
                    0
                  }
                  accentColor="#A78BFA"
                />
                <SignalMeter
                  label="Spatial ELA Anomaly"
                  value={result.technical_details.ela_anomaly_score ?? 0}
                  accentColor="#568BFF"
                />
              </div>

              <div className="space-y-2 text-sm leading-relaxed text-[#9BAAB5]">
                <p className="text-[#F3F5F4]">{result.authenticity_assessment}</p>
                <p>{result.detection_explanation}</p>
              </div>

              <div className="rounded border border-[#F1B95B]/40 bg-[#F1B95B]/10 p-3.5 text-xs leading-relaxed text-[#F3F5F4]">
                <strong className="text-[#F1B95B]">Model Limitations:</strong>{" "}
                {result.limitations_notice}
              </div>
            </div>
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
    return "border-[#34C78A] bg-[#34C78A]/10 text-[#34C78A]";
  }
  if (verdict === "FALSE") {
    return "border-[#F16F76] bg-[#F16F76]/10 text-[#F16F76]";
  }
  if (verdict === "PARTIALLY TRUE" || verdict === "MISLEADING") {
    return "border-[#F1B95B] bg-[#F1B95B]/10 text-[#F1B95B]";
  }
  return "border-[#61B8F4] bg-[#61B8F4]/10 text-[#61B8F4]";
}

function NewsVerificationWorkspace() {
  const [claim, setClaim] = useState("");
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NewsVerifyResult | null>(null);

  const canSubmit = !loading && (claim.trim().length > 0 || url.trim().length > 0);

  const handleVerify = async () => {
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    try {
      const res = await verifyNewsClaim({
        claim: claim.trim() || undefined,
        url: url.trim() || undefined,
      });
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 space-y-6">
      <div className="border-b border-[#293A48] pb-5">
        <h1 className="font-editorial text-3xl font-bold text-[#F3F5F4]">
          News Claim Verification
        </h1>
        <p className="mt-1.5 text-sm text-[#9BAAB5]">
          Retrieve live public sources, cross-examine supporting and
          contradicting findings, and export a cited investigation report.
        </p>
      </div>

      {/* Submission Desk */}
      <div className="rounded border border-[#293A48] bg-[#131E29] p-5 space-y-4">
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <label
              htmlFor="veridica-claim-input"
              className="block text-xs font-semibold text-[#F3F5F4]"
            >
              Claim or Headline
            </label>
            <textarea
              id="veridica-claim-input"
              rows={3}
              value={claim}
              onChange={(e) => setClaim(e.target.value)}
              placeholder="Enter a news claim or statement to verify..."
              className="mt-2 w-full rounded border border-[#293A48] bg-[#0B1118] px-3.5 py-2.5 text-sm text-[#F3F5F4] placeholder:text-[#9BAAB5]/60 focus:border-[#36D6C3] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            <div>
              <label
                htmlFor="veridica-url-input"
                className="block text-xs font-semibold text-[#F3F5F4]"
              >
                Article URL (optional)
              </label>
              <input
                id="veridica-url-input"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="mt-2 w-full rounded border border-[#293A48] bg-[#0B1118] px-3.5 py-2.5 font-mono text-xs text-[#F3F5F4] placeholder:text-[#9BAAB5]/60 focus:border-[#36D6C3] focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={!canSubmit}
              onClick={handleVerify}
              className="inline-flex w-full items-center justify-center gap-2 rounded bg-[#36D6C3] px-5 py-2.5 text-sm font-semibold text-[#0B1118] hover:bg-[#2ec2b0] disabled:cursor-not-allowed disabled:opacity-40 transition-colors"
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

        {error && (
          <div
            role="alert"
            className="rounded border border-[#F16F76]/50 bg-[#F16F76]/10 p-3 text-xs text-[#F16F76]"
          >
            {error}
          </div>
        )}
      </div>

      {loading && (
        <div className="rounded border border-[#293A48] bg-[#131E29] p-6">
          <LoadingStageBar label="Retrieving web sources and evaluating evidence" />
        </div>
      )}

      {result && !loading && (
        <div className="rounded border border-[#293A48] bg-[#131E29] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#293A48] pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`rounded border px-3 py-1 text-xs font-semibold ${verdictBadgeStyle(
                  result.verdict
                )}`}
              >
                {result.verdict}
              </span>
              <span className="font-mono text-xs text-[#9BAAB5]">
                Verified {new Date(result.verified_at).toLocaleString()}
              </span>
            </div>

            <button
              type="button"
              disabled={downloading}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded border border-[#293A48] bg-[#1B2936] px-3.5 py-1.5 text-xs font-medium text-[#F3F5F4] hover:border-[#36D6C3] disabled:opacity-50"
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5 text-[#36D6C3]" />
              )}
              <span>Download PDF Report</span>
            </button>
          </div>

          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#F3F5F4]">
              {result.submitted_claim}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#9BAAB5]">
              {result.claim_summary}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded border border-[#293A48] bg-[#1B2936] p-4">
              <h3 className="text-xs font-semibold text-[#34C78A]">
                Supporting Evidence
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#F3F5F4] list-disc list-inside">
                {result.supporting_evidence.length > 0 ? (
                  result.supporting_evidence.map((ev, i) => <li key={i}>{ev}</li>)
                ) : (
                  <li className="list-none text-[#9BAAB5]">
                    No supporting evidence retrieved.
                  </li>
                )}
              </ul>
            </div>

            <div className="rounded border border-[#293A48] bg-[#1B2936] p-4">
              <h3 className="text-xs font-semibold text-[#F16F76]">
                Contradicting Evidence
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#F3F5F4] list-disc list-inside">
                {result.contradictory_evidence.length > 0 ? (
                  result.contradictory_evidence.map((ev, i) => <li key={i}>{ev}</li>)
                ) : (
                  <li className="list-none text-[#9BAAB5]">
                    No contradicting evidence retrieved.
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* Evidence Ledger */}
          <div>
            <h3 className="text-xs font-semibold text-[#F3F5F4] mb-3">
              Retrieved Sources ({result.sources.length})
            </h3>
            <div className="divide-y divide-[#293A48] rounded border border-[#293A48] bg-[#0B1118]">
              {result.sources.map((src, i) => (
                <div key={`${src.url}-${i}`} className="p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#61B8F4]">
                      {src.source_name} ({src.credibility_tier})
                    </span>
                    <span className="font-mono uppercase text-[11px] text-[#9BAAB5]">
                      {src.stance}
                    </span>
                  </div>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#F3F5F4] hover:text-[#36D6C3]"
                  >
                    <span>{src.article_title}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                  </a>
                  {src.publication_date && (
                    <div className="text-[11px] font-mono text-[#9BAAB5]">
                      Published: {src.publication_date}
                    </div>
                  )}
                  <p className="text-xs leading-relaxed text-[#9BAAB5]">
                    {src.excerpt}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded border border-[#293A48] bg-[#1B2936] p-4">
            <h3 className="text-xs font-semibold text-[#F3F5F4]">
              Final Conclusion
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#F3F5F4]">
              {result.final_conclusion}
            </p>
          </div>
        </div>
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
      <div className="border-b border-[#293A48] pb-5">
        <h1 className="font-editorial text-3xl font-bold text-[#F3F5F4]">
          Investigation Methodology
        </h1>
        <p className="mt-1.5 text-sm text-[#9BAAB5]">
          VERIDICA is designed around transparent evidence collection and
          explicit uncertainty disclosure.
        </p>
      </div>

      <div className="divide-y divide-[#293A48] rounded border border-[#293A48] bg-[#131E29]">
        <div className="p-5">
          <h2 className="font-editorial text-lg font-semibold text-[#F3F5F4]">
            Probabilistic Image Forensics
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#9BAAB5]">
            Images are inspected using the Smaug EmbeddingGemma-2 vision model
            combined with 4x4 spatial Error Level Analysis (ELA). Confidence
            scores are calibrated between 1.2% and 98.8% because no neural
            detector is infallible on real-world photography.
          </p>
        </div>

        <div className="p-5">
          <h2 className="font-editorial text-lg font-semibold text-[#F3F5F4]">
            Source-Grounded Claim Verification
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#9BAAB5]">
            Claims and optional URLs are checked with SSRF protections, searched
            against live web sources, and evaluated strictly from retrieved
            documents. Absence of evidence is classified as Insufficient Evidence
            or Unverified rather than False.
          </p>
        </div>

        <div className="p-5">
          <h2 className="font-editorial text-lg font-semibold text-[#F3F5F4]">
            Audit-Ready PDF Exports
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#9BAAB5]">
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

  return (
    <div className="min-h-screen bg-[#0B1118] text-[#F3F5F4] surface-grid">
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
            <header className="flex items-center justify-between border-b border-[#293A48] bg-[#131E29] px-4 py-3 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
                className="rounded border border-[#293A48] bg-[#1B2936] p-1.5 text-[#F3F5F4]"
              >
                <Menu className="h-4 w-4" />
              </button>
              <span className="font-editorial text-base font-bold text-[#F3F5F4]">
                VERIDICA
              </span>
              <span className="h-2 w-2 rounded-full bg-[#36D6C3]" />
            </header>

            <main className="flex-1">
              <AnimatePresence mode="wait">
                <PageTransition key={page}>
                  {page === "overview" && (
                    <OverviewPage onNavigate={setPage} health={health} />
                  )}
                  {page === "image" && <ImageDetectionWorkspace />}
                  {page === "news" && <NewsVerificationWorkspace />}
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
