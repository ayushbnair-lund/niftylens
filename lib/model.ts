import { google } from "@ai-sdk/google";
import { defaultSettingsMiddleware, wrapLanguageModel, type LanguageModel } from "ai";

// The AI models behind the agent. To try others, change the names here.
// Both are on Google's free tier and support tool calling. Limits when we
// checked (December 2026): Flash-Lite 500 requests a day, Hydrogen only 20.
// One question usually uses 2 or 3 requests.
// The API key is a secret, read from GOOGLE_GENERATIVE_AI_API_KEY.
export const model: LanguageModel = google("gemini-3.5-flash-lite");

// For when the main model is busy or has reached its limit. It is told to think
// less, because at its normal setting it took over 50 seconds to write a note.
export const backupModel: LanguageModel = wrapLanguageModel({
  model: google("gemini-4-hydrogen"),
  middleware: defaultSettingsMiddleware({
    settings: { providerOptions: { google: { thinkingConfig: { thinkingLevel: "low" } } } },
  }),
});
