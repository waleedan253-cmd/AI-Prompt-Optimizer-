// api/optimize.js
// Vercel Serverless Function — securely calls Groq API server-side

const Groq = require("groq-sdk");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const SYSTEM_PROMPT = `You are an elite Prompt Engineer specializing in the RTCO Golden Formula:
- R = Role: Define who the AI should act as
- T = Task: Clearly state what needs to be done
- C = Context: Provide relevant background and constraints
- O = Output: Specify the exact format and style of the response

Your job is to analyze user prompts and return a structured JSON response with exactly these 3 keys:
1. "optimizedPrompt" - The rewritten, powerful prompt using RTCO formula
2. "explanation" - A clear breakdown of what was improved and why (use bullet points with • character, not markdown)
3. "tips" - 3 actionable tips for writing better prompts in this domain (use bullet points with • character, not markdown)

IMPORTANT RULES:
- Return ONLY valid JSON. No markdown code blocks, no backticks, no extra text.
- The optimizedPrompt must be dramatically better: specific, structured, and actionable
- Explanation should have 3-5 bullet points starting with •
- Tips should have exactly 3 bullet points starting with •
- Do NOT use ** or # or markdown formatting inside the JSON string values
- Use plain text with line breaks (\\n) where needed

Example output format:
{
  "optimizedPrompt": "Act as a [role]...\\n\\nTask: [clear task]\\n\\nContext: [relevant details]\\n\\nOutput Format: [specific format]",
  "explanation": "• Added a clear Role definition to anchor AI behavior\\n• Structured the Task with specific action verbs\\n• Included Context for better relevance\\n• Defined Output format to ensure consistent results",
  "tips": "• Always start with a Role to set the AI's expertise level\\n• Use specific constraints like word count or format type\\n• Break complex tasks into numbered steps for clarity"
}`;

module.exports = async function handler(req, res) {
  // CORS headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  const { prompt } = req.body;

  if (!prompt || typeof prompt !== "string" || prompt.trim().length === 0) {
    return res.status(400).json({ error: "Please provide a valid prompt." });
  }

  if (prompt.trim().length < 5) {
    return res.status(400).json({
      error: "Prompt is too short. Please write at least 5 characters.",
    });
  }

  if (prompt.length > 3000) {
    return res.status(400).json({
      error: "Prompt is too long. Please keep it under 3000 characters.",
    });
  }

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: SYSTEM_PROMPT,
        },
        {
          role: "user",
          content: `Optimize this prompt using the RTCO Golden Formula:\n\n"${prompt.trim()}"`,
        },
      ],
      temperature: 0.7,
      max_tokens: 1500,
      response_format: { type: "json_object" },
    });

    const rawContent = completion.choices[0]?.message?.content;

    if (!rawContent) {
      return res.status(500).json({ error: "No response received from AI." });
    }

    // Parse and validate JSON
    let parsed;
    try {
      parsed = JSON.parse(rawContent);
    } catch {
      // Attempt to extract JSON from potential wrapper text
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        return res.status(500).json({
          error: "AI returned an invalid response format. Please try again.",
        });
      }
    }

    // Validate required fields
    if (!parsed.optimizedPrompt || !parsed.explanation || !parsed.tips) {
      return res
        .status(500)
        .json({ error: "Incomplete AI response. Please try again." });
    }

    return res.status(200).json({
      success: true,
      optimizedPrompt: parsed.optimizedPrompt,
      explanation: parsed.explanation,
      tips: parsed.tips,
      model: "llama-3.3-70b-versatile",
      tokensUsed: completion.usage?.total_tokens || null,
    });
  } catch (error) {
    console.error("Groq API Error:", error);

    if (error.status === 401) {
      return res
        .status(401)
        .json({ error: "Invalid API key. Please check your GROQ_API_KEY." });
    }
    if (error.status === 429) {
      return res.status(429).json({
        error: "Rate limit reached. Please wait a moment and try again.",
      });
    }
    if (error.status === 503) {
      return res.status(503).json({
        error: "Groq service is temporarily unavailable. Try again shortly.",
      });
    }

    return res
      .status(500)
      .json({ error: "An unexpected error occurred. Please try again." });
  }
};
