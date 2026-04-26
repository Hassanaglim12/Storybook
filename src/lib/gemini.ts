import { GoogleGenAI, Modality, Type } from "@google/genai";

export interface StoryPage {
  text: string;
  imageUrl?: string;
  audioBase64?: string;
}

export interface Story {
  title: string;
  pages: StoryPage[];
}

const getAI = () => new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const geminiService = {
  async generateStory(prompt: string): Promise<Story> {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite-preview",
      contents: `Create a short, engaging story for kids based on this prompt: "${prompt}". 
      The story should have exactly 5 pages. Each page should have 2-3 sentences.
      Return the story as a JSON object with a "title" and a "pages" array where each item is a string (the text for that page).`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            pages: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ["title", "pages"]
        }
      }
    });

    const data = JSON.parse(response.text || "{}");
    return {
      title: data.title || "A Magical Adventure",
      pages: (data.pages || []).map((text: string) => ({ text }))
    };
  },

  async generateImage(pageText: string, storyTitle: string, size: "1K" | "2K" | "4K" = "1K"): Promise<string> {
    const ai = getAI();
    const prompt = `A beautiful, whimsical, and colorful children's book illustration for the story "${storyTitle}". 
    The scene is: ${pageText}. 
    Style: Soft watercolor, vibrant colors, friendly characters, magical atmosphere.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-image-preview',
      contents: {
        parts: [{ text: prompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1",
          imageSize: size
        }
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    throw new Error("Failed to generate image");
  },

  async generateSpeech(text: string): Promise<string> {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Read this story page with a warm, friendly, and expressive storyteller voice: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' }, // Kore is a good warm voice
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("Failed to generate speech");
    return base64Audio;
  }
};
