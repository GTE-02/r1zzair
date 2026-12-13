import { ApiError } from "./api";

/** Pulls the text out of a PDF (server side). */
export async function extractPdfText(bytes: Uint8Array): Promise<string> {
  try {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(bytes);
    const { text } = await extractText(pdf, { mergePages: true });
    return typeof text === "string" ? text : (text as string[]).join("\n\n");
  } catch (e) {
    console.error("[r1zz] PDF read failed:", e instanceof Error ? e.message : e);
    throw new ApiError(
      "We couldn't read that PDF. If it's a scan or a picture of text, paste the schedule text in the box instead.",
      422
    );
  }
}
