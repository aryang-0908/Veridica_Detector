import axios from "axios";
import type {
  HealthStatus,
  ImageAnalysisResult,
  NewsVerifyResult,
} from "../types/veridica";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "http://localhost:8000";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 120000,
});

export function extractApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0 && detail[0]?.msg) {
      return String(detail[0].msg);
    }
    if (error.code === "ERR_NETWORK") {
      return "Cannot connect to the VERIDICA backend server. Make sure the FastAPI server is running on port 8000.";
    }
    return error.message || "An unexpected API error occurred.";
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "An unexpected error occurred.";
}

export async function fetchHealthStatus(): Promise<HealthStatus> {
  const { data } = await apiClient.get<HealthStatus>("/api/health");
  return data;
}

export async function analyzeImage(file: File): Promise<ImageAnalysisResult> {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await apiClient.post<ImageAnalysisResult>(
    "/api/image/analyze",
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
    }
  );
  return data;
}

export async function verifyNewsClaim(payload: {
  claim?: string;
  url?: string;
}): Promise<NewsVerifyResult> {
  const { data } = await apiClient.post<NewsVerifyResult>("/api/news/verify", payload);
  return data;
}

export async function downloadImageReport(
  result: ImageAnalysisResult,
  imageDataUrl?: string | null
): Promise<Blob> {
  const { data } = await apiClient.post<Blob>(
    "/api/report/image",
    {
      ...result,
      image_data_url: imageDataUrl || null,
    },
    { responseType: "blob" }
  );
  return data;
}

export async function downloadNewsReport(result: NewsVerifyResult): Promise<Blob> {
  const { data } = await apiClient.post<Blob>("/api/report/news", result, {
    responseType: "blob",
  });
  return data;
}
