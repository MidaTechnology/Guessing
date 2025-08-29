import "dotenv/config";
import express from "express";
import OpenAI from "openai";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { HttpsProxyAgent } from "https-proxy-agent";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const proxy = "http://127.0.0.1:3000";

app.use(express.json());
// 提供静态页面
app.use(express.static(path.join(__dirname, "public")));

/** 转发聊天请求 */
app.post("/api/chat", async (req, res) => {
  try {
    const { provider, messages } = req.body; // 前端会把全部历史发过来
    if (!messages) return res.status(400).json({ error: "missing messages" });
    let baseParams = {};
    let params = {};
    if (provider == "deepseek") {
      baseParams = {
        baseURL: "https://api.deepseek.com",
        apiKey: process.env.DEEPSEEK_API_KEY,
      };
      params = {
        model: "deepseek-chat",
      };
    } else {
      baseParams = {
        apiKey: process.env.OPENAI_API_KEY,
      };
      params = {
        model: "gpt-4o",
        temperature: 0.7,
      };
    }
    const openai = new OpenAI({
      ...baseParams,
      timeout: 60_000, // 60 s 超时
      httpAgent: proxy ? new HttpsProxyAgent(proxy) : undefined,
    });
    const completion = await openai.chat.completions.create({
      ...params,
      messages,
    });
    res.json({ reply: completion.choices[0].message.content });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "OpenAI 失败" });
  }
});

app.listen(3000, () =>
  console.log(`Server listening on http://127.0.0.1:3000`)
);
