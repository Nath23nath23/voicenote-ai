
const multer = require("multer");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 4 * 1024 * 1024
  }
});

async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed."
    });
  }

  if (!process.env.GROQ_API_KEY) {
    return res.status(503).json({
      error: "Groq API key is missing. Configure GROQ_API_KEY in Vercel."
    });
  }

  upload.single("audio")(req, res, async (err) => {
    if (err) {
      return res.status(400).json({
        error:
          err.code === "LIMIT_FILE_SIZE"
            ? "Audio file is too large. Maximum size is 4 MB."
            : "Unable to process the audio upload."
      });
    }

    try {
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

      formData.append("model", "whisper-large-v3");
      formData.append("response_format", "verbose_json");
      formData.append("temperature", "0");

      formData.append(
        "prompt",
        "Natural Philippine Taglish conversation. Filipino Tagalog mixed with English. Preserve exact spoken words, code-switching, slang, names, and technical terms. Do not translate or formalize."
      );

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
          error: "No speech was detected."
        });
      }

      return res.status(200).json({
        transcript: data.text.trim()
      });

    } catch (error) {
      console.error("Transcription error:", error);

      return res.status(500).json({
        error: "Unable to transcribe audio. Please try again."
      });
    }
  });
}

module.exports = handler;

module.exports.config = {
  api: {
    bodyParser: false
  }
};
