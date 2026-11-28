import { motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSearch,
  Globe,
  HelpCircle,
  Link2,
  Loader2,
  Scale,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import {
  downloadNewsReport,
  extractApiError,
  verifyNewsClaim,
} from "../services/api";
import type { NewsVerdict, NewsVerifyResult } from "../types/veridica";

function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function getVerdictStyles(verdict: NewsVerdict) {
  switch (verdict) {
    case "VERIFIED":
    case "MOSTLY TRUE":
      return {
        badge: "border-emerald-400/50 bg-emerald-500/15 text-emerald-300",
        ring: "border-emerald-400/35",
        icon: CheckCircle2,
      };
    case "PARTIALLY TRUE":
    case "MISLEADING":
      return {
        badge: "border-amber-400/50 bg-amber-500/15 text-amber-300",
        ring: "border-amber-400/35",
        icon: ShieldAlert,
      };
    case "FALSE":
      return {
        badge: "border-rose-400/50 bg-rose-500/15 text-rose-300",
        ring: "border-rose-400/35",
        icon: XCircle,
      };
    default:
      return {
        badge: "border-sky-400/50 bg-sky-500/15 text-sky-300",
        ring: "border-sky-400/35",
        icon: HelpCircle,
      };
  }
}

function getStanceBadge(stance: "supports" | "contradicts" | "contextualizes") {
  if (stance === "supports") {
    return "border-emerald-400/40 bg-emerald-500/15 text-emerald-300";
  }
  if (stance === "contradicts") {
    return "border-rose-400/40 bg-rose-500/15 text-rose-300";
  }
  return "border-sky-400/40 bg-sky-500/15 text-sky-300";
}

export function NewsVerificationPage() {
  const [claimText, setClaimText] = useState("");
  const [articleUrl, setArticleUrl] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<NewsVerifyResult | null>(null);

  const trimmedClaim = claimText.trim();
  const trimmedUrl = articleUrl.trim();
  const urlLooksValid = trimmedUrl === "" || isValidHttpUrl(trimmedUrl);
  const canSubmit =
    !isVerifying &&
    (trimmedClaim.length > 0 || (trimmedUrl.length > 0 && urlLooksValid));

  const handleVerify = async () => {
    if (!canSubmit) return;
    setIsVerifying(true);
    setErrorMsg(null);
    try {
      const response = await verifyNewsClaim({
        claim: trimmedClaim || undefined,
        url: trimmedUrl || undefined,
      });
      setResult(response);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setIsVerifying(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!result || isDownloading) return;
    setIsDownloading(true);
    setErrorMsg(null);
    try {
      const blob = await downloadNewsReport(result);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `VERIDICA_News_Report_${result.verification_id.slice(0, 8)}.pdf`;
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

  const styles = result ? getVerdictStyles(result.verdict) : null;
  const VerdictIcon = styles?.icon || HelpCircle;

  return (
    <div className="relative z-10 mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-3xl mx-auto"
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">
          <FileSearch className="h-3.5 w-3.5" />
          Evidence Investigation Engine
        </span>
        <h1 className="mt-4 font-display text-3xl font-extrabold tracking-wide text-white sm:text-4xl">
          NEWS CLAIM VERIFICATION
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-300">
          Question the headline. Investigate the evidence. Discover what is
          actually true.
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
            <p className="font-semibold">Verification Notice</p>
            <p className="mt-0.5 text-rose-200/90">{errorMsg}</p>
          </div>
        </motion.div>
      )}

      {/* Input Interface */}
      <div className="mt-8 glass-card rounded-3xl p-6 sm:p-8 space-y-6">
        {/* A. News Claim / Text Input */}
        <div>
          <label
            htmlFor="news-claim-input"
            className="block font-heading text-sm font-semibold text-slate-200"
          >
            News Claim / Statement
          </label>
          <textarea
            id="news-claim-input"
            rows={5}
            value={claimText}
            onChange={(e) => setClaimText(e.target.value)}
            placeholder="Enter a news headline or claim you want to verify..."
            className="mt-2 w-full rounded-2xl border border-slate-700/80 bg-slate-950/70 px-4 py-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
          />
        </div>

        {/* B. Optional News URL Input */}
        <div>
          <label
            htmlFor="news-url-input"
            className="flex items-center gap-2 font-heading text-sm font-semibold text-slate-200"
          >
            <Link2 className="h-4 w-4 text-violet-400" />
            <span>Article URL (Optional)</span>
          </label>
          <input
            id="news-url-input"
            type="url"
            value={articleUrl}
            onChange={(e) => setArticleUrl(e.target.value)}
            placeholder="Paste the original news article URL (optional)"
            className={`mt-2 w-full rounded-2xl border bg-slate-950/70 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 ${
              urlLooksValid
                ? "border-slate-700/80 focus:border-violet-400 focus:ring-violet-500/30"
                : "border-rose-500/60 focus:border-rose-400 focus:ring-rose-500/30"
            }`}
          />
          <p className="mt-1.5 text-xs text-slate-400">
            Providing the original article URL can help improve the investigation.
          </p>
          {!urlLooksValid && (
            <p className="mt-1 text-xs text-rose-400">
              Please enter a valid http:// or https:// URL.
            </p>
          )}
        </div>

        {/* Verify Button */}
        <button
          type="button"
          disabled={!canSubmit}
          onClick={handleVerify}
          className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-blue-600 px-6 py-4 font-display text-sm font-bold tracking-[0.15em] text-white transition-all hover:from-violet-500 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isVerifying ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>INVESTIGATING EVIDENCE & SOURCES...</span>
            </>
          ) : (
            <>
              <FileSearch className="h-5 w-5" />
              <span>VERIFY THE NEWS</span>
            </>
          )}
        </button>
      </div>

      {/* Results Dashboard */}
      {result && styles && (
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          aria-label="News Verification Results"
          className={`mt-8 glass-card rounded-3xl p-6 sm:p-8 border ${styles.ring} space-y-7`}
        >
          {/* 1. Verification Verdict Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-white/10 pb-6">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                Verification Verdict
              </span>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 font-display text-sm font-bold tracking-wider ${styles.badge}`}
                >
                  <VerdictIcon className="h-4 w-4" />
                  {result.verdict}
                </span>
                <span className="text-xs text-slate-400">
                  Verified: {new Date(result.verified_at).toLocaleString()}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={isDownloading}
              onClick={handleDownloadPdf}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-violet-400/40 bg-violet-500/15 px-5 py-3 text-xs font-bold uppercase tracking-wider text-violet-200 hover:bg-violet-500/25 disabled:opacity-50 transition-colors"
            >
              {isDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>DOWNLOAD VERIFICATION REPORT</span>
            </button>
          </div>

          {/* 2. Claim Summary */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/55 p-5">
            <h2 className="font-heading text-base font-semibold text-white">
              Claim Summary
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">
              {result.claim_summary}
            </p>
            {result.extracted_article_title && (
              <p className="mt-2 text-xs text-slate-400">
                Extracted Article: {result.extracted_article_title}
              </p>
            )}
          </div>

          {/* 3. Detailed Analysis */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/55 p-5 space-y-4">
            <h2 className="font-heading text-base font-semibold text-white">
              Detailed Analysis
            </h2>
            <div className="grid gap-4 md:grid-cols-2 text-sm">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  What the Claim Says
                </h3>
                <p className="mt-1.5 text-slate-300 leading-relaxed">
                  {result.detailed_analysis.what_claim_says}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                  What the Evidence Establishes
                </h3>
                <p className="mt-1.5 text-slate-300 leading-relaxed">
                  {result.detailed_analysis.what_evidence_establishes}
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3 pt-2 text-xs sm:text-sm">
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
                <h4 className="font-semibold text-emerald-300">
                  Supported / Accurate Elements
                </h4>
                <ul className="mt-2 space-y-1.5 text-slate-300 list-disc list-inside">
                  {result.detailed_analysis.correct_parts.length > 0 ? (
                    result.detailed_analysis.correct_parts.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))
                  ) : (
                    <li className="list-none text-slate-500">
                      None definitively established.
                    </li>
                  )}
                </ul>
              </div>

              <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3.5">
                <h4 className="font-semibold text-rose-300">
                  Contradicted / Disputed Elements
                </h4>
                <ul className="mt-2 space-y-1.5 text-slate-300 list-disc list-inside">
                  {result.detailed_analysis.incorrect_parts.length > 0 ? (
                    result.detailed_analysis.incorrect_parts.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))
                  ) : (
                    <li className="list-none text-slate-500">
                      No direct contradictions found.
                    </li>
                  )}
                </ul>
              </div>

              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5">
                <h4 className="font-semibold text-amber-300">Missing Context</h4>
                <ul className="mt-2 space-y-1.5 text-slate-300 list-disc list-inside">
                  {result.detailed_analysis.missing_context.length > 0 ? (
                    result.detailed_analysis.missing_context.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))
                  ) : (
                    <li className="list-none text-slate-500">
                      No major context gaps flagged.
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </div>

          {/* 4. Supporting & Contradictory Evidence */}
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/55 p-5">
              <h2 className="font-heading text-base font-semibold text-emerald-300">
                Supporting Evidence
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-300 list-disc list-inside">
                {result.supporting_evidence.length > 0 ? (
                  result.supporting_evidence.map((ev, idx) => (
                    <li key={idx}>{ev}</li>
                  ))
                ) : (
                  <li className="list-none text-slate-500">
                    No corroborating evidence retrieved.
                  </li>
                )}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/55 p-5">
              <h2 className="font-heading text-base font-semibold text-rose-300">
                Contradictory Evidence
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-300 list-disc list-inside">
                {result.contradictory_evidence.length > 0 ? (
                  result.contradictory_evidence.map((ev, idx) => (
                    <li key={idx}>{ev}</li>
                  ))
                ) : (
                  <li className="list-none text-slate-500">
                    No contradictory evidence retrieved.
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* 5. Source Credibility */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Globe className="h-4 w-4 text-cyan-400" />
              <h2 className="font-heading text-base font-semibold text-white">
                Source Credibility & Retrieved References ({result.sources.length})
              </h2>
            </div>

            {result.sources.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 text-sm text-slate-400">
                No external sources were retrieved for this query.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {result.sources.map((src, idx) => (
                  <div
                    key={`${src.url}-${idx}`}
                    className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-cyan-300">
                          {src.source_name} ({src.credibility_tier})
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${getStanceBadge(
                            src.stance
                          )}`}
                        >
                          {src.stance}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-white line-clamp-2">
                        {src.article_title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-400">
                        {src.publication_date
                          ? `Published: ${src.publication_date} • `
                          : ""}
                        Relevance: {src.relevance}
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-300 line-clamp-3">
                        {src.excerpt}
                      </p>
                    </div>

                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300 hover:text-cyan-200 underline underline-offset-4 break-all"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      <span>{src.url}</span>
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 6. Final Conclusion */}
          <div className="rounded-2xl border border-violet-500/30 bg-violet-500/10 p-5 space-y-2">
            <div className="flex items-center gap-2 font-heading text-base font-semibold text-white">
              <Scale className="h-4 w-4 text-violet-300" />
              <span>Final Evidence-Based Conclusion</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-200">
              {result.final_conclusion}
            </p>
          </div>

          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-200/90">
            <strong className="text-amber-200">Limitations Notice:</strong>{" "}
            {result.limitations_notice}
          </div>
        </motion.section>
      )}
    </div>
  );
}
