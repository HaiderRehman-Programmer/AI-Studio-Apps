
import { GoogleGenAI, Type } from "@google/genai";
import { Concept, NoteAnalysis } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

const analysisSchema = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description: "A concise summary of the notes provided."
    },
    concepts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          definition: { type: Type.STRING },
          example: { type: Type.STRING },
          importance: { 
            type: Type.STRING,
            description: "Importance for exams: High, Medium, or Low"
          },
          tags: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        },
        required: ["id", "title", "definition", "example", "importance", "tags"]
      }
    },
    studyTips: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Exam specific tips for these concepts."
    }
  },
  required: ["summary", "concepts", "studyTips"]
};

export const analyzeStudyNotes = async (content: string, subject: string, images?: string[]): Promise<NoteAnalysis> => {
  const parts: any[] = [
    { text: `Analyze the following study notes and materials for the subject "${subject}". 
    Extract key exam concepts, provide clear definitions, and concrete examples.
    Categorize them by importance for an upcoming exam.
    
    Notes/Context:
    ${content}` }
  ];

  if (images && images.length > 0) {
    images.forEach(imgBase64 => {
      // Assuming images are sent as base64 without the prefix "data:image/png;base64,"
      parts.push({
        inlineData: {
          data: imgBase64.split(',')[1],
          mimeType: "image/png"
        }
      });
    });
  }

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: { parts },
    config: {
      responseMimeType: "application/json",
      responseSchema: analysisSchema
    }
  });

  return JSON.parse(response.text);
};

export const getDeepExplanation = async (concept: Concept, subject: string): Promise<string> => {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Explain the concept "${concept.title}" from the subject "${subject}" in detail.
    Include:
    1. A simple analogy to understand it.
    2. How it typically appears in exam questions.
    3. A step-by-step application of the concept.
    4. Potential pitfalls or common mistakes students make.`,
    config: {
      temperature: 0.7,
      systemInstruction: "You are an expert tutor who simplifies complex exam topics."
    }
  });

  return response.text;
};
