
const express = require("express");
const multer = require("multer");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 24 * 1024 * 1024
  }
});

// TAGLISH VOICE TRANSCRIPTION
router.post("/transcribe", upload.single("audio"), async (req, res) => {
  try {
    if (!process.env.GROQ_API_KEY) {
      return res.status(503).json({
        error: "Groq API key is missing. Check your .env file."
      });
    }

    if (!req.file) {
      return res.status(400).json({
        error: "No audio recording was received."
      });
    }

    const formData = new FormData();

    const audioBlob = new Blob([req.file.buffer], {
      type: req.file.mimetype || "audio/webm"
    });

    formData.append(
      "file",
      audioBlob,
      req.file.originalname || "recording.webm"
    );

    // Higher-accuracy multilingual model
    formData.append("model", "whisper-large-v3");

    // Preserve the original spoken language
    formData.append("response_format", "verbose_json");

    // Automatic language detection for Taglish
    // Do not force Filipino or English.

    // Filipino-English vocabulary and transcription guidance
    formData.append(
      "prompt",
      "Natural Philippine Taglish conversation. Filipino Tagalog mixed with English. Preserve exact spoken words, code-switching, slang, names and technical terms. Examples: meeting, project, assignment, deadline, submit, update, application, system, requirements, presentation, documentation. Do not translate or formalize. Use natural punctuation."
    );

    formData.append("temperature", "0");

    const response = await fetch(
      "https://api.groq.com/openai/v1/audio/transcriptions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: formData
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq transcription error:", data);

      return res.status(response.status).json({
        error: data.error?.message || "Audio transcription failed."
      });
    }

    if (!data.text || !data.text.trim()) {
      return res.status(502).json({
        error: "No speech was detected in the recording."
      });
    }

    return res.json({
      transcript: data.text.trim()
    });

  } catch (error) {
    console.error("Transcription error:", error);

    return res.status(500).json({
      error: "Unable to transcribe audio. Please try again."
    });
  }
});

// AI NOTE SUMMARIZATION
router.post("/summarize", async (req, res) => {
  try {
    const { transcript } = req.body;

    if (!transcript || typeof transcript !== "string" || !transcript.trim()) {
      return res.status(400).json({
        error: "Please provide text to summarize."
      });
    }

    if (!process.env.GROQ_API_KEY) {
      return res.status(503).json({
        error: "AI is not configured yet. Add your GROQ_API_KEY to the .env file."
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
          messages: [
            {
              role: "system",
              content: `
You are VoiceNote AI, a highly accurate Filipino-English note-taking assistant.

Your task is to organize transcripts written in Filipino, Tagalog, English, and Taglish.

LANGUAGE RULES:
- Understand natural Philippine Taglish.
- Preserve the original meaning of Filipino and English expressions.
- Use natural Taglish when the transcript is Taglish.
- Do not translate everything into English.
- Do not unnecessarily convert Filipino expressions into formal Filipino.
- Keep names, dates, numbers and technical terms accurate.

ACCURACY RULES:
- Do not invent information.
- Do not assume missing details.
- Correct obvious transcription errors only when the intended word is clear.
- If a statement is unclear, identify it as unclear.
- Do not add tasks or deadlines that were not mentioned.

OUTPUT FORMAT:

Summary
Provide a concise summary of the conversation.

Key Points
List the important information discussed.

Action Items
List tasks, responsible persons and deadlines only when explicitly mentioned.
If there are no action items, write "None identified".
              `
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

    return res.json({ notes });

  } catch (error) {
    console.error("Summarization error:", error);

    return res.status(500).json({
      error: "Unable to generate notes. Please try again."
    });
  }
});

module.exports = router;
