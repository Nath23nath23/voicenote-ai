
const transcriptInput = document.getElementById("transcriptInput");
const recordBtn = document.getElementById("recordBtn");
const recordTitle = document.getElementById("recordTitle");
const recordHint = document.getElementById("recordHint");
const recordingStatus = document.getElementById("recordingStatus");
const wordCount = document.getElementById("wordCount");
const summarizeBtn = document.getElementById("summarizeBtn");
const resultPanel = document.getElementById("resultPanel");
const notesOutput = document.getElementById("notesOutput");
const message = document.getElementById("message");

let mediaRecorder = null;
let audioChunks = [];
let audioStream = null;
let isRecording = false;
let currentNotes = "";

// =====================================
// WORD COUNT
// =====================================

function updateWordCount() {
  const count = transcriptInput.value.trim()
    ? transcriptInput.value.trim().split(/\s+/).length
    : 0;

  wordCount.textContent = `${count} ${count === 1 ? "word" : "words"}`;
}

// =====================================
// MESSAGE DISPLAY
// =====================================

function showMessage(text, isError = false) {
  message.textContent = text;
  message.className = isError ? "message error" : "message";
}

// =====================================
// CLEAR TRANSCRIPT
// =====================================

transcriptInput.addEventListener("input", updateWordCount);

document.getElementById("clearBtn").addEventListener("click", () => {
  transcriptInput.value = "";
  updateWordCount();
  showMessage("");
});

// =====================================
// MICROPHONE RECORDING WITH GROQ
// =====================================

function resetRecordingInterface() {
  isRecording = false;

  recordBtn.classList.remove("recording");
  recordBtn.setAttribute("aria-pressed", "false");
  recordBtn.setAttribute("aria-label", "Start voice recording");

  recordTitle.textContent = "Tap to start recording";
  recordHint.textContent = "Allow microphone access when requested.";
  recordingStatus.textContent = "READY";
}

recordBtn.addEventListener("click", async () => {

  // STOP RECORDING
  if (isRecording && mediaRecorder) {
    mediaRecorder.stop();
    return;
  }

  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error(
        "Microphone recording is not supported. Use Chrome or Edge on localhost or HTTPS."
      );
    }

    if (!window.MediaRecorder) {
      throw new Error("Your browser does not support audio recording.");
    }

    // REQUEST MICROPHONE ACCESS
    audioStream = await navigator.mediaDevices.getUserMedia({
      audio: true
    });

    audioChunks = [];

    // SELECT AUDIO FORMAT
    let mimeType = "";

    if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
      mimeType = "audio/webm;codecs=opus";
    } else if (MediaRecorder.isTypeSupported("audio/webm")) {
      mimeType = "audio/webm";
    } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
      mimeType = "audio/mp4";
    }

    const options = mimeType ? { mimeType } : {};

    mediaRecorder = new MediaRecorder(audioStream, options);

    // COLLECT AUDIO
    mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        audioChunks.push(event.data);
      }
    };

    // RECORDING STARTED
    mediaRecorder.onstart = () => {
      isRecording = true;

      recordBtn.classList.add("recording");
      recordBtn.setAttribute("aria-pressed", "true");
      recordBtn.setAttribute("aria-label", "Stop voice recording");

      recordTitle.textContent = "Listening... tap to stop";
      recordHint.textContent = "Speak clearly. Tap the microphone when finished.";
      recordingStatus.textContent = "RECORDING";

      showMessage("Recording started. Speak now.");
    };

    // RECORDING STOPPED
    mediaRecorder.onstop = async () => {
      isRecording = false;

      recordBtn.classList.remove("recording");
      recordBtn.setAttribute("aria-pressed", "false");
      recordBtn.setAttribute("aria-label", "Start voice recording");

      recordTitle.textContent = "Processing recording...";
      recordHint.textContent = "Sending audio to Groq Whisper.";
      recordingStatus.textContent = "PROCESSING";

      // RELEASE MICROPHONE
      if (audioStream) {
        audioStream.getTracks().forEach(track => track.stop());
        audioStream = null;
      }

      // CREATE AUDIO FILE
      const audioBlob = new Blob(audioChunks, {
        type: mediaRecorder.mimeType || "audio/webm"
      });

      if (!audioBlob.size) {
        resetRecordingInterface();
        showMessage("No audio was captured. Please try again.", true);
        return;
      }

      try {
        // PREPARE AUDIO UPLOAD
        const formData = new FormData();

        const extension = audioBlob.type.includes("mp4")
          ? "mp4"
          : "webm";

        formData.append(
          "audio",
          audioBlob,
          `recording.${extension}`
        );

        showMessage("Transcribing your recording. Please wait.");

        // SEND TO GROQ WHISPER
        const response = await fetch("/api/transcribe", {
          method: "POST",
          body: formData
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "Unable to transcribe your recording."
          );
        }

        const transcript = (data.transcript || "").trim();

        if (!transcript) {
          throw new Error("No speech was detected. Please try again.");
        }

        // INSERT TRANSCRIPTION INTO TEXTAREA
        const existingText = transcriptInput.value.trim();

        transcriptInput.value = existingText
          ? existingText + " " + transcript
          : transcript;

        updateWordCount();

        recordTitle.textContent = "Transcription complete!";
        recordHint.textContent = "Your transcript is ready. You can edit it below.";
        recordingStatus.textContent = "READY";

        showMessage("Your voice has been successfully transcribed.");

      } catch (error) {
        console.error("Transcription error:", error);

        recordTitle.textContent = "Transcription failed";
        recordHint.textContent = "Check your connection and try again.";
        recordingStatus.textContent = "ERROR";

        showMessage(error.message, true);

      } finally {
        audioChunks = [];
      }
    };

    // RECORDING ERROR
    mediaRecorder.onerror = (event) => {
      console.error("MediaRecorder error:", event.error);

      if (audioStream) {
        audioStream.getTracks().forEach(track => track.stop());
        audioStream = null;
      }

      resetRecordingInterface();
      showMessage("An error occurred while recording audio.", true);
    };

    // START RECORDING
    mediaRecorder.start();

  } catch (error) {
    console.error("Microphone error:", error);

    if (audioStream) {
      audioStream.getTracks().forEach(track => track.stop());
      audioStream = null;
    }

    resetRecordingInterface();

    if (
      error.name === "NotAllowedError" ||
      error.name === "PermissionDeniedError"
    ) {
      showMessage(
        "Microphone access denied. Allow microphone permission in your browser settings.",
        true
      );
    } else if (error.name === "NotFoundError") {
      showMessage(
        "No microphone detected. Connect a microphone and try again.",
        true
      );
    } else {
      showMessage(error.message || "Unable to start recording.", true);
    }
  }
});

// =====================================
// AI SUMMARIZATION
// =====================================

summarizeBtn.addEventListener("click", async () => {
  const transcript = transcriptInput.value.trim();

  if (!transcript) {
    return showMessage(
      "Please record or enter some text first.",
      true
    );
  }

  summarizeBtn.disabled = true;
  summarizeBtn.textContent = "Generating notes...";

  showMessage("AI is organizing your notes. Please wait.");

  resultPanel.hidden = false;
  notesOutput.textContent = "Generating...";

  try {
    const response = await fetch("/api/summarize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ transcript })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Unable to generate notes."
      );
    }

    currentNotes = data.notes;
    notesOutput.textContent = currentNotes;

    showMessage("Your notes are ready.");

  } catch (error) {
    console.error("Summarization error:", error);

    notesOutput.textContent = "";
    resultPanel.hidden = true;

    showMessage(error.message, true);

  } finally {
    summarizeBtn.disabled = false;
    summarizeBtn.innerHTML = '✦ Generate AI notes <span>→</span>';
  }
});

// =====================================
// COPY NOTES
// =====================================

document.getElementById("copyBtn").addEventListener("click", async () => {
  if (!currentNotes) return;

  try {
    await navigator.clipboard.writeText(currentNotes);
    showMessage("Notes copied to clipboard.");
  } catch {
    showMessage(
      "Copy failed. Select the notes and copy them manually.",
      true
    );
  }
});

// =====================================
// SAVE NOTES
// =====================================

document.getElementById("saveBtn").addEventListener("click", () => {
  if (!currentNotes) return;

  const saved = JSON.parse(
    localStorage.getItem("voicenote-saved") || "[]"
  );

  saved.unshift({
    id: Date.now(),
    title: transcriptInput.value.trim().slice(0, 48) || "Untitled note",
    notes: currentNotes,
    date: new Date().toLocaleString()
  });

  localStorage.setItem(
    "voicenote-saved",
    JSON.stringify(saved)
  );

  showMessage("Note saved in this browser.");
});

// =====================================
// DOWNLOAD NOTES
// =====================================

document.getElementById("downloadBtn").addEventListener("click", () => {
  if (!currentNotes) return;

  const blob = new Blob([currentNotes], {
    type: "text/plain"
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = "voicenote-notes.txt";
  a.click();

  URL.revokeObjectURL(url);
});

// =====================================
// SAVED NOTES HISTORY
// =====================================

function showHistory() {
  document.getElementById("workspaceView").hidden = true;
  document.getElementById("historyView").hidden = false;

  document.getElementById("pageTitle").textContent = "Saved notes";

  document.getElementById("historyBtn").classList.add("active");
  document.getElementById("newNoteBtn").classList.remove("active");

  const list = document.getElementById("notesList");

  const saved = JSON.parse(
    localStorage.getItem("voicenote-saved") || "[]"
  );

  list.innerHTML = "";

  if (!saved.length) {
    list.innerHTML =
      '<div class="empty-state">No saved notes yet. Generate and save your first note.</div>';
    return;
  }

  saved.forEach((note) => {
    const card = document.createElement("article");
    card.className = "saved-card";

    const content = document.createElement("div");

    const title = document.createElement("h3");
    title.textContent = note.title;

    const preview = document.createElement("p");
    preview.textContent =
      `${note.date}\n${note.notes.slice(0, 180)}...`;

    const open = document.createElement("button");
    open.textContent = "Open";

    open.addEventListener("click", () => {
      currentNotes = note.notes;
      notesOutput.textContent = note.notes;
      resultPanel.hidden = false;

      document.getElementById("historyView").hidden = true;
      document.getElementById("workspaceView").hidden = false;

      document.getElementById("pageTitle").textContent = "Your saved note";

      notesOutput.scrollIntoView({
        behavior: "smooth"
      });
    });

    content.append(title, preview);
    card.append(content, open);
    list.append(card);
  });
}

document.getElementById("historyBtn").addEventListener("click", showHistory);

// =====================================
// NEW NOTE
// =====================================

document.getElementById("newNoteBtn").addEventListener("click", () => {
  document.getElementById("historyView").hidden = true;
  document.getElementById("workspaceView").hidden = false;

  document.getElementById("pageTitle").textContent = "Create a new note";

  document.getElementById("historyBtn").classList.remove("active");
  document.getElementById("newNoteBtn").classList.add("active");
});

// =====================================
// INITIALIZE
// =====================================

updateWordCount();
