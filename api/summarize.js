
module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed."
    });
  }

  try {
    const { transcript } = req.body || {};

    if (
      !transcript ||
      typeof transcript !== "string" ||
      !transcript.trim()
    ) {
      return res.status(400).json({
        error: "Please provide text to summarize."
      });
    }

    if (transcript.length > 30000) {
      return res.status(413).json({
        error: "Transcript is too long. Please shorten it and try again."
      });
    }

    if (!process.env.GROQ_API_KEY) {
      return res.status(503).json({
        error: "AI is not configured. Add GROQ_API_KEY to Vercel environment variables."
      });
    }

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-120b",
          temperature: 0.2,
          max_completion_tokens: 1500,
          messages: [
            {
              role: "system",
              content: `You are VoiceNote AI, an accurate AI note-taking assistant.

Convert transcripts into clear, organized notes.

Instructions:
- Preserve the original meaning and important details.
- Support Filipino, English, and Taglish.
- Do not invent information.
- Correct obvious transcription errors when the intended meaning is clear.
- Keep technical terms, names, and important figures.
- Use simple, professional language.
- Make the notes easy to read.

Use this format:

SUMMARY
A short overview of the discussion.

KEY POINTS
- Important topics and details.

ACTION ITEMS
- Tasks, responsibilities, or next steps.
- If no action items are mentioned, state "No specific action items identified."

IMPORTANT DETAILS
- Names, dates, numbers, decisions, and other relevant information.`
            },
            {
              role: "user",
              content: `Create accurate organized notes from this transcript:\n\n${transcript}`
            }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq summarization error:", data);

      return res.status(response.status).json({
        error: data.error?.message || "The AI service request failed."
      });
    }

    const notes = data.choices?.[0]?.message?.content;

    if (!notes) {
      return res.status(502).json({
        error: "The AI returned an empty response."
      });
    }

    return res.status(200).json({
      notes: notes.trim()
    });

  } catch (error) {
    console.error("Summarization error:", error);

    return res.status(500).json({
      error: "Unable to generate notes. Please try again."
    });
  }
};
