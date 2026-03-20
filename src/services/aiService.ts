import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function getDispatchSuggestion(context: string) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `You are an expert fuel dispatch consultant. Analyze the following situation and provide a concise, actionable recommendation for a dispatcher. 
      Situation: ${context}`,
      config: {
        temperature: 0.7,
      }
    });
    return response.text;
  } catch (error) {
    console.error("AI Service Error:", error);
    return "Unable to generate suggestion at this time.";
  }
}
