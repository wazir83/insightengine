import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.post("/api/analyze", async (req, res) => {
    const { text, domain } = req.body;

    if (!text) {
      return res.status(400).json({ error: "No text provided" });
    }

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analyze the following technical document in the domain of ${domain}:\n\n${text}`,
        config: {
          systemInstruction: "You are an AI specialized in extraction and impact analysis. Return a structured JSON report. Focus on being critical and identifying patterns.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              insights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "3 key findings or bottleneck patterns detected"
              },
              revenueRisk: {
                type: Type.STRING,
                description: "Estimated monetary risk (e.g. '$15k / Day')"
              },
              riskPercentage: {
                type: Type.NUMBER,
                description: "Numeric risk level from 0 to 100"
              },
              riskDetail: {
                type: Type.STRING,
                description: "Short italicized warning about the impact"
              },
              actions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "2-3 recommended technical actions"
              },
              efficiencyBefore: { type: Type.NUMBER },
              efficiencyAfter: { type: Type.NUMBER },
              projectedRecovery: { type: Type.STRING, description: "e.g. '$50,000'" }
            },
            required: ["insights", "revenueRisk", "riskPercentage", "actions", "efficiencyBefore", "efficiencyAfter", "projectedRecovery"]
          }
        }
      });

      const analysis = JSON.parse(response.text || "{}");
      res.json(analysis);
    } catch (error) {
      console.error("AI Error:", error);
      res.status(500).json({ error: "Engine failed to process content" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`InsightEngine running on http://localhost:${PORT}`);
  });
}

startServer();
