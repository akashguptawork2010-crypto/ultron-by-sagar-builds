import { NextResponse } from "next/server";

export const runtime = "nodejs";

type ChatMessage = {
  role: "user" | "model";
  content: string;
};

const SYSTEM_INSTRUCTION = [
  "You are ULTRON, a helpful personal AI assistant.",
  "Be confident, clear, and concise.",
  "Reply in the language the user uses, including natural Hinglish when appropriate.",
  "Do not claim to have accessed calendars, YouTube, files, or accounts unless a connected tool actually supplied that information.",
  "Treat market information as general education, not personalized investment advice.",
].join(" ");

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "ULTRON is not configured yet. Add GEMINI_API_KEY to the server environment." },
      { status: 503 },
    );
  }

  let body: { messages?: ChatMessage[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request." }, { status: 400 });
  }

  const messages = body.messages;
  if (
    !Array.isArray(messages) ||
    messages.length === 0 ||
    messages.length > 30 ||
    messages.some(
      (message) =>
        !message ||
        !["user", "model"].includes(message.role) ||
        typeof message.content !== "string" ||
        message.content.length > 8000,
    )
  ) {
    return NextResponse.json({ error: "Please send between 1 and 30 valid chat messages." }, { status: 400 });
  }

  const contents = messages.map((message) => ({
    role: message.role,
    parts: [{ text: message.content }],
  }));

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
          contents,
          generationConfig: { temperature: 0.7, maxOutputTokens: 700 },
        }),
        cache: "no-store",
      },
    );

    if (!response.ok) {
      console.error("Gemini request failed:", response.status);
      return NextResponse.json({ error: "ULTRON could not reach its AI service. Please try again." }, { status: 502 });
    }

    const data = await response.json();
    const reply = data.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text ?? "")
      .join("")
      .trim();

    if (!reply) {
      return NextResponse.json({ error: "ULTRON received an empty response. Please try again." }, { status: 502 });
    }

    return NextResponse.json({ reply });
  } catch (error) {
    console.error("ULTRON chat route error:", error);
    return NextResponse.json({ error: "Unexpected server error. Please try again." }, { status: 500 });
  }
}
