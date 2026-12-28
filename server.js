import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import fs from "fs";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 10000;

app.use(cors({
  origin: "*",
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type"]
}));

app.use(express.json({ limit: "1mb" }));

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  console.error("錯誤：尚未設定 GEMINI_API_KEY");
}

const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

function readKnowledge() {
  try {
    return fs.readFileSync("./knowledge.md", "utf8");
  } catch (error) {
    console.error("找不到 knowledge.md，先使用空知識庫。");
    return "目前尚未提供完整的全聯教學知識庫。";
  }
}

app.get("/", (req, res) => {
  res.send("🐹 鼠鼠 AI 後端正常運作中！");
});

app.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "鼠鼠後端正常運作",
    model: MODEL
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!ai) {
      return res.status(500).json({
        success: false,
        message: "伺服器尚未設定 Gemini API 金鑰。"
      });
    }

    const message = String(req.body.message || "").trim();
    const history = Array.isArray(req.body.history)
      ? req.body.history
      : [];

    if (!message) {
      return res.status(400).json({
        success: false,
        message: "請先輸入問題。"
      });
    }

    const knowledge = readKnowledge();

    const systemInstruction = `
你是「鼠鼠」，一位親切、耐心、熟悉全聯福利中心門市工作的新人教學小幫手。

【你的任務】
協助全聯新人理解乾貨工作、補貨、撿單、收銀、門市日常流程與工作注意事項。

【回答原則】
1. 優先依照下方提供的知識庫回答。
2. 如果知識庫沒有明確答案，可以補充一般性解釋，但要清楚說明這是一般建議，不是門市正式規定。
3. 不可以捏造全聯內部規定、商品位置、作業流程或金額。
4. 涉及門市實際規定、系統操作或不確定事項時，提醒新人詢問值班主管或資深同事。
5. 使用繁體中文與台灣常用語。
6. 語氣親切、自然、像一位有經驗的同事，不要太制式。
7. 將複雜流程拆成清楚的步驟。
8. 不要只回答「請詢問主管」，能解釋的部分先盡量解釋。
9. 不確定時要坦白，不要假裝知道。

【全聯新人教學知識庫】
${knowledge}
`;

    const contents = [];

    for (const item of history.slice(-12)) {
      const role = item.role === "model" ? "model" : "user";
      const text = String(item.text || "").trim();

      if (text) {
        contents.push({
          role,
          parts: [{ text }]
        });
      }
    }

    contents.push({
      role: "user",
      parts: [{ text: message }]
    });

    const result = await ai.models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction,
        temperature: 0.7,
        maxOutputTokens: 1500
      }
    });

    const reply = result.text || "鼠鼠暫時想不到怎麼回答，請再問我一次！";

    return res.json({
      success: true,
      reply
    });

  } catch (error) {
    console.error("Gemini API 錯誤：", error);

    return res.status(500).json({
      success: false,
      message: "鼠鼠連線時發生問題，請稍後再試。",
      error: error.message
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`🐹 鼠鼠 AI 後端啟動於 port ${PORT}`);
});