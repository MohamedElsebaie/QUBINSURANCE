
import { AttendanceRecord, Employee } from "../types";

/**
 * Safely stringifies an object without throwing circular structure errors
 */
export const safeStringify = (obj: any, space?: number | string): string => {
  if (obj === undefined) return "";
  if (typeof obj === "string") return obj;
  const seen = new WeakSet();
  try {
    return JSON.stringify(
      obj,
      (key, value) => {
        if (typeof value === "object" && value !== null) {
          if (seen.has(value)) {
            return "[Circular]";
          }
          seen.add(value);
        }
        return value;
      },
      space
    );
  } catch {
    try {
      return String(obj);
    } catch {
      return "";
    }
  }
};

/**
 * Identifies if an error is related to API Quota limits (429 RESOURCE_EXHAUSTED)
 */
export const isQuotaError = (error: any): boolean => {
  if (!error) return false;
  if (error?.isQuotaError) return true;
  
  let msg = "";
  if (typeof error === "string") {
    msg = error;
  } else if (error?.message && typeof error.message === "string") {
    msg = error.message;
  } else if (error?.error?.message && typeof error.error.message === "string") {
    msg = error.error.message;
  } else {
    msg = safeStringify(error);
  }

  const status = error?.status || error?.error?.status || "";
  const code = error?.code || error?.error?.code || 0;
  return (
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("quota") ||
    msg.includes("Quota") ||
    msg.includes("rate-limits") ||
    msg.includes("exceeded your current quota") ||
    status === "RESOURCE_EXHAUSTED" ||
    code === 429 ||
    status === 429
  );
};

export const cleanJsonResponse = (text: string): any => {
  if (!text) throw new Error("AI returned an empty response");
  try {
    const firstBrace = text.indexOf('{');
    const firstBracket = text.indexOf('[');
    if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
      const lastBracket = text.lastIndexOf(']');
      if (lastBracket !== -1) {
        return JSON.parse(text.substring(firstBracket, lastBracket + 1).replace(/[\u0000-\u001F\u007F-\u009F]/g, "").trim());
      }
    } else if (firstBrace !== -1) {
      const lastBrace = text.lastIndexOf('}');
      if (lastBrace !== -1) {
        return JSON.parse(text.substring(firstBrace, lastBrace + 1).replace(/[\u0000-\u001F\u007F-\u009F]/g, "").trim());
      }
    }
    return JSON.parse(text.trim());
  } catch (e: any) {
    try {
        return JSON.parse(text.replace(/```json/g, "").replace(/```/g, "").trim());
    } catch (innerError) {
        throw new Error("AI returned invalid data format");
    }
  }
};

/**
 * Robust Client-Side Proxy to Call Server /api/gemini/proxy (keeps API keys protected, handles 429/503/fallbacks)
 */
export const callGeminiProxy = async (params: { model?: string; contents: any; config?: any }): Promise<{ text: string; candidates?: any[] }> => {
  try {
    const response = await fetch("/api/gemini/proxy", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(params),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err: any = new Error(data?.error || `Gemini proxy error: ${response.statusText}`);
      err.isQuotaError = response.status === 429 || data?.isQuotaError || false;
      err.status = response.status;
      throw err;
    }

    return { text: data.text || "", candidates: data.candidates };
  } catch (error: any) {
    // If fetch failed completely or server returned error
    if (error?.message?.includes("Failed to fetch") || error?.message?.includes("fetch failed")) {
      const netErr: any = new Error("Network / Proxy unavailable");
      netErr.isNetworkError = true;
      throw netErr;
    }
    throw error;
  }
};

export const generateSpeech = async (text: string, lang: 'ar' | 'en' = 'ar'): Promise<string | null> => {
    try {
        const response = await fetch("/api/speech", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ text, lang })
        });
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            console.warn("TTS Notice:", errData?.error || response.statusText);
            return null;
        }
        const data = await response.json();
        return data.data || null;
    } catch (error) {
        console.warn("TTS Proxy Notice:", error);
        return null;
    }
};

export const generateAttendanceInsights = async (
  employees: Employee[],
  records: AttendanceRecord[],
  lang: 'en' | 'ar' = 'en'
): Promise<string> => {
  try {
    const response = await fetch("/api/attendance-insights", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ employees, records, lang })
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
        if (response.status === 429 || isQuotaError(data?.error)) {
            return lang === 'ar' 
              ? "⚠️ تم تجاوز الحد المسموح به للاستخدام اليومي للذكاء الاصطناعي (Quota Exceeded). يرجى المحاولة لاحقاً." 
              : "⚠️ AI Daily Quota exceeded. Please try again later.";
        }
        throw new Error(data?.error || "Proxy Insights Error");
    }
    return data?.insights || (lang === 'ar' ? "لا توجد بيانات متاحة حالياً." : "No insights available.");
  } catch (error: any) {
    if (isQuotaError(error)) {
      return lang === 'ar' ? "⚠️ تم تجاوز الحد المسموح به للاستخدام اليومي للذكاء الاصطناعي (Quota Exceeded). يرجى المحاولة لاحقاً." : "⚠️ AI Quota exceeded. Please try again later.";
    }
    return lang === 'ar' 
      ? `⚠️ تعذر توليد التحليل: ${error?.message || "خطأ غير متوقع"}`
      : `AI Notice: ${error?.message || "Unexpected issue"}`;
  }
};


