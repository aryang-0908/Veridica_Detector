export type AppPage = "home" | "image" | "news" | "about";

export type ImageClassification =
  | "LIKELY AUTHENTIC"
  | "LIKELY AI-GENERATED"
  | "UNCERTAIN / INCONCLUSIVE";

export interface ImageTechnicalDetails {
  width: number;
  height: number;
  format: string;
  color_mode: string;
  file_size_bytes: number;
  sha256_prefix: string;
  inference_device: string;
  inference_time_ms: number;
  preprocessing: string;
  global_ai_probability?: number | null;
  peak_patch_ai_probability?: number | null;
  ela_anomaly_score?: number | null;
  localized_manipulation_flagged?: boolean;
  patches_analyzed?: number;
}

export interface ImageAnalysisResult {
  analysis_id: string;
  filename: string;
  classification: ImageClassification;
  confidence_score: number;
  ai_generated_probability: number | null;
  real_image_probability: number | null;
  authenticity_assessment: string;
  detection_explanation: string;
  limitations_notice: string;
  model_name: string;
  model_version: string;
  analyzed_at: string;
  technical_details: ImageTechnicalDetails;
}

export type NewsVerdict =
  | "VERIFIED"
  | "MOSTLY TRUE"
  | "PARTIALLY TRUE"
  | "MISLEADING"
  | "FALSE"
  | "UNVERIFIED"
  | "INSUFFICIENT EVIDENCE";

export interface SourceCredibilityItem {
  source_name: string;
  article_title: string;
  publication_date: string | null;
  url: string;
  domain: string;
  credibility_tier: string;
  relevance: string;
  stance: "supports" | "contradicts" | "contextualizes";
  excerpt: string;
}

export interface DetailedClaimAnalysis {
  what_claim_says: string;
  what_evidence_establishes: string;
  correct_parts: string[];
  incorrect_parts: string[];
  missing_context: string[];
  sub_claims: string[];
}

export interface NewsVerifyResult {
  verification_id: string;
  submitted_claim: string;
  submitted_url: string | null;
  extracted_article_title: string | null;
  verdict: NewsVerdict;
  claim_summary: string;
  detailed_analysis: DetailedClaimAnalysis;
  supporting_evidence: string[];
  contradictory_evidence: string[];
  sources: SourceCredibilityItem[];
  final_conclusion: string;
  verified_at: string;
  engine_version: string;
  limitations_notice: string;
}

export interface HealthStatus {
  status: string;
  service: string;
  version: string;
  smaug_model_id: string;
  smaug_ready: boolean;
  smaug_status_message: string;
  llm_configured: boolean;
  search_provider: string;
  database_status: string;
}
