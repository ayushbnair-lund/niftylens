import { google } from "@ai-sdk/google";
import type { LanguageModel } from "ai";

// The AI model behind the agent. To try another one, change the name here.
// "gemini-4-hydrogen" is on Google's free tier and supports tool calling. In our
// tests (December 2026) it was much faster than "gemini-helium", also free.
// The API key is a secret, read from GOOGLE_GENERATIVE_AI_API_KEY.
export const model: LanguageModel = google("gemini-4-hydrogen");
