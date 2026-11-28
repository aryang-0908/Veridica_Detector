import { motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  FileImage,
  HelpCircle,
  Loader2,
  RefreshCw,
  ScanEye,
  ShieldAlert,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import {
  analyzeImage,
  downloadImageReport,
  extractApiError,
} from "../services/api";
import type { ImageAnalysisResult, ImageClassification } from "../types/veridica";

const MAX_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getClassificationStyles(classification: ImageClassification) {
  switch (classification) {
    case "LIKELY AUTHENTIC":
      return {
        badge: "border-emerald-400/50 bg-emerald-500/15 text-emerald-300",
        ring: "border-emerald-400/40",
        bar: "from-emerald-400 to-teal-500",
        icon: CheckCircle2,
      };
    case "LIKELY AI-GENERATED":
      return {
        badge: "border-rose-400/50 bg-rose-500/15 text-rose-300",
        ring: "border-rose-400/40",
        bar: "from-rose-500 to-orange-500",
        icon: ShieldAlert,
      };
    default:
      return {
        badge: "border-amber-400/50 bg-amber-500/15 text-amber-300",
        ring: "border-amber-400/40",
        bar: "from-amber-400 to-yellow-500",
        icon: HelpCircle,
      };
  }
}

export function ImageIdentifierPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ImageAnalysisResult | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const onDrop = useCallback(
    (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
      setErrorMsg(null);
      if (rejectedFiles.length > 0) {
        const firstErr = rejectedFiles[0].errors[0];
        setErrorMsg(
          firstErr?.message ||
            "Unsupported file. Please upload a JPG, JPEG, PNG, or WEBP image under 15 MB."
        );
        return;
      }
      const file = acceptedFiles[0];
      if (!file) return;

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const objectUrl = URL.createObjectURL(file);
      setSelectedFile(file);
      setPreviewUrl(objectUrl);
      setResult(null);

      // Read data URL for embedding in PDF report
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setPreviewDataUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    },
    [previewUrl]
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: {
      "image/jpeg": [".jpg", ".jpeg"],
      "image/png": [".png"],
      "image/webp": [".webp"],
    },
    maxFiles: 1,
    maxSize: MAX_SIZE_BYTES,
    noClick: Boolean(selectedFile),
  });

  const handleClear = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setPreviewDataUrl(null);
    setResult(null);
    setErrorMsg(null);
  };

  const handleVerifyImage = async () => {
    if (!selectedFile || isAnalyzing) return;
    setIsAnalyzing(true);
    setErrorMsg(null);
    try {
      const analysis = await analyzeImage(selectedFile);
      setResult(analysis);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!result || isDownloading) return;
    setIsDownloading(true);
    setErrorMsg(null);
    try {
      const blob = await downloadImageReport(result, previewDataUrl);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `VERIDICA_Image_Report_${result.analysis_id.slice(0, 8)}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setIsDownloading(false);
    }
  };

  const styles = result ? getClassificationStyles(result.classification) : null;
  const VerdictIcon = styles?.icon || ScanEye;

  return (
    <div className="relative z-10 mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-3xl mx-auto"
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
          <ScanEye className="h-3.5 w-3.5" />
          Visual Forensics Module
        </span>
        <h1 className="mt-4 font-display text-3xl font-extrabold tracking-wide text-white sm:text-4xl">
          AI IMAGE AUTHENTICITY DETECTOR
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-300">
          Upload an image to investigate whether it is human-created,
          AI-generated, or potentially manipulated.
        </p>
      </motion.div>

      {/* Error Alert */}
      {errorMsg && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
          <div>
            <p className="font-semibold">Analysis Error</p>
            <p className="mt-0.5 text-rose-200/90">{errorMsg}</p>
          </div>
        </motion.div>
      )}

      {/* Upload & Action Panel */}
      <div className="mt-8 glass-card rounded-3xl p-6 sm:p-8">
        {!selectedFile ? (
          <div
            {...getRootProps()}
            className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-16 text-center transition-all ${
              isDragActive
                ? "border-cyan-400 bg-cyan-500/10"
                : "border-slate-700/80 bg-slate-900/40 hover:border-cyan-400/50 hover:bg-slate-900/60"
            }`}
          >
            <input {...getInputProps()} aria-label="Upload image file" />
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-500/10 text-cyan-300 group-hover:scale-105 transition-transform">
              <UploadCloud className="h-8 w-8" />
            </div>

            <p className="mt-5 font-heading text-lg font-semibold text-white">
              Drag & Drop Your Image Here
            </p>
            <span className="my-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-400">
              OR
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                open();
              }}
              className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-5 py-2.5 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              Browse Files
            </button>
            <p className="mt-4 text-xs text-slate-400">
              Supported formats: JPG, JPEG, PNG, WEBP (max 15 MB)
            </p>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12 items-center">
            {/* Image Preview with Scanning Animation */}
            <div className="lg:col-span-6">
              <div className="relative overflow-hidden rounded-2xl border border-cyan-500/30 bg-slate-950/80 aspect-[4/3] flex items-center justify-center">
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt={`Uploaded preview: ${selectedFile.name}`}
                    className="max-h-full max-w-full object-contain"
                  />
                )}

                {/* Animated Scanning Overlay */}
                {isAnalyzing && (
                  <div className="absolute inset-0 bg-cyan-950/45 backdrop-blur-[2px] flex flex-col items-center justify-center">
                    <div className="animate-scanline absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-cyan-400/50 to-transparent" />
                    <div className="relative z-10 flex flex-col items-center gap-3 rounded-2xl border border-cyan-400/40 bg-slate-950/85 px-6 py-4">
                      <Loader2 className="h-7 w-7 animate-spin text-cyan-300" />
                      <span className="font-display text-xs tracking-[0.2em] text-cyan-200 uppercase">
                        Scanning Image Forensics...
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* File Metadata & Verify Trigger */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-5">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                    <FileImage className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-white">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-slate-400">
                      {formatBytes(selectedFile.size)} •{" "}
                      {selectedFile.type || "image"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={open}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/40 hover:text-white disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Replace Image
                  </button>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={handleClear}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={!selectedFile || isAnalyzing}
                onClick={handleVerifyImage}
                className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-4 font-display text-sm font-bold tracking-[0.15em] text-white transition-all hover:from-cyan-400 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>ANALYZING WITH SMAUG...</span>
                  </>
                ) : (
                  <>
                    <ScanEye className="h-5 w-5" />
                    <span>VERIFY IMAGE</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Disabled Verify Button when no file is uploaded */}
        {!selectedFile && (
          <div className="mt-6">
            <button
              type="button"
              disabled
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-800/70 px-6 py-4 font-display text-sm font-bold tracking-[0.15em] text-slate-500 cursor-not-allowed border border-slate-700/50"
            >
              <ScanEye className="h-5 w-5" />
              <span>VERIFY IMAGE</span>
            </button>
          </div>
        )}
      </div>

      {/* Analysis Results Dashboard */}
      {result && styles && (
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          aria-label="Image Analysis Results"
          className={`mt-8 glass-card rounded-3xl p-6 sm:p-8 border ${styles.ring}`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-white/10 pb-6">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                Forensic Classification
              </span>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 font-display text-sm font-bold tracking-wider ${styles.badge}`}
                >
                  <VerdictIcon className="h-4 w-4" />
                  {result.classification}
                </span>
                <span className="text-xs text-slate-400">
                  ID: {result.analysis_id.slice(0, 12)}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={isDownloading}
              onClick={handleDownloadPdf}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-cyan-400/40 bg-cyan-500/15 px-5 py-3 text-xs font-bold uppercase tracking-wider text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50 transition-colors"
            >
              {isDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>DOWNLOAD IMAGE ANALYSIS REPORT</span>
            </button>
          </div>

          {/* Probability & Confidence Metrics */}
          <div className="mt-6 grid gap-5 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
              <p className="text-xs uppercase tracking-wider text-slate-400">
                Model Confidence Score
              </p>
              <p className="mt-1 font-display text-3xl font-bold text-white">
                {result.confidence_score.toFixed(1)}%
              </p>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${styles.bar}`}
                  style={{ width: `${Math.min(100, result.confidence_score)}%` }}
                />
              </div>
            </div>

            {result.ai_generated_probability !== null && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
                <p className="text-xs uppercase tracking-wider text-slate-400">
                  AI-Generated Signal
                </p>
                <p className="mt-1 font-display text-3xl font-bold text-rose-300">
                  {result.ai_generated_probability.toFixed(1)}%
                </p>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-rose-500 to-orange-400"
                    style={{
                      width: `${Math.min(100, result.ai_generated_probability)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {result.real_image_probability !== null && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
                <p className="text-xs uppercase tracking-wider text-slate-400">
                  Authentic-Image Signal
                </p>
                <p className="mt-1 font-display text-3xl font-bold text-emerald-300">
                  {result.real_image_probability.toFixed(1)}%
                </p>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                    style={{
                      width: `${Math.min(100, result.real_image_probability)}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Assessment & Explanation */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-3">
              <h3 className="font-heading text-base font-semibold text-white">
                Authenticity Assessment
              </h3>
              <p className="text-sm leading-relaxed text-slate-300">
                {result.authenticity_assessment}
              </p>
              <h4 className="pt-2 font-heading text-sm font-semibold text-cyan-200">
                Detection Explanation
              </h4>
              <p className="text-sm leading-relaxed text-slate-300">
                {result.detection_explanation}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-3">
              <div className="flex items-center gap-2 text-white font-heading font-semibold">
                <Cpu className="h-4 w-4 text-cyan-400" />
                <span>Model & Technical Telemetry</span>
              </div>
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-slate-400">Model</dt>
                  <dd className="font-medium text-slate-200 mt-0.5">
                    {result.model_name}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Version</dt>
                  <dd className="font-medium text-slate-200 mt-0.5">
                    {result.model_version}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Resolution</dt>
                  <dd className="font-medium text-slate-200 mt-0.5">
                    {result.technical_details.width} ×{" "}
                    {result.technical_details.height} px
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Format / Mode</dt>
                  <dd className="font-medium text-slate-200 mt-0.5">
                    {result.technical_details.format} (
                    {result.technical_details.color_mode})
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Inference Device</dt>
                  <dd className="font-medium text-slate-200 mt-0.5">
                    {result.technical_details.inference_device} (
                    {result.technical_details.inference_time_ms.toFixed(0)} ms)
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Analyzed At</dt>
                  <dd className="font-medium text-slate-200 mt-0.5">
                    {new Date(result.analyzed_at).toLocaleString()}
                  </dd>
                </div>
                {result.technical_details.peak_patch_ai_probability != null && (
                  <div>
                    <dt className="text-slate-400">Peak Local Patch AI</dt>
                    <dd className="font-medium text-cyan-300 mt-0.5">
                      {result.technical_details.peak_patch_ai_probability.toFixed(1)}% ({result.technical_details.patches_analyzed ?? 1} crops)
                    </dd>
                  </div>
                )}
                {result.technical_details.ela_anomaly_score != null && (
                  <div>
                    <dt className="text-slate-400">ELA Spatial Anomaly</dt>
                    <dd className="font-medium text-slate-200 mt-0.5">
                      {result.technical_details.ela_anomaly_score.toFixed(1)} / 100
                      {result.technical_details.localized_manipulation_flagged ? " (Flagged)" : ""}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </div>

          {/* Limitations Disclaimer */}
          <div className="mt-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-200/90">
            <strong className="text-amber-200">
              Scientific Limitations Notice:
            </strong>{" "}
            {result.limitations_notice}
          </div>
        </motion.section>
      )}
    </div>
  );
}
