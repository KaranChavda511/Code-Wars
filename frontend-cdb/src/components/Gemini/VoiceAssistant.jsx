import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import API from "../../services/api.js";
import { getErrorMessage } from "../../services/errors.js";
import Icon from "../Shared/Icon.jsx";
import "./VoiceAssistant.css";

const STATUS = {
  IDLE: "idle",
  LISTENING: "listening",
  THINKING: "thinking",
  SPEAKING: "speaking",
  ERROR: "error",
};

const STATUS_META = {
  [STATUS.IDLE]:      { label: "STANDBY",   tone: "neutral" },
  [STATUS.LISTENING]: { label: "LISTENING", tone: "live"    },
  [STATUS.THINKING]:  { label: "PROCESSING",tone: "warn"    },
  [STATUS.SPEAKING]:  { label: "RESPONDING",tone: "ok"      },
  [STATUS.ERROR]:     { label: "ERROR",     tone: "error"   },
};

/* — speech synthesis helper — */
const speak = (text) => {
  if (!("speechSynthesis" in window)) return null;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-IN";
  u.pitch = 1.05;
  u.rate = 1;
  const voices = window.speechSynthesis.getVoices();
  const preferred =
    voices.find((v) => v.name.toLowerCase().includes("google")) ||
    voices.find((v) => v.lang?.startsWith("en"));
  if (preferred) u.voice = preferred;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return u;
};

const getSpeechRecognition = () =>
  typeof window === "undefined"
    ? undefined
    : window.SpeechRecognition || window.webkitSpeechRecognition;

/* — time format — */
const timestamp = (date = new Date()) =>
  date.toTimeString().slice(0, 8); // HH:MM:SS

const VoiceAssistant = () => {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(STATUS.IDLE);
  const [messages, setMessages] = useState([]);
  const [supported] = useState(() => Boolean(getSpeechRecognition()));
  const [errorMessage, setErrorMessage] = useState("");

  const recognitionRef = useRef(null);
  const logRef = useRef(null);

  const pushMessage = (msg) =>
    setMessages((prev) => [...prev, { ...msg, time: timestamp() }]);

  const callGemini = async (text) => {
    setStatus(STATUS.THINKING);
    try {
      const { data } = await API.post("/gemini/generate", { text });
      const reply = data?.reply?.trim() || "No reply received.";
      pushMessage({ role: "assistant", content: reply });
      setStatus(STATUS.SPEAKING);
      const utter = speak(reply);
      if (utter) {
        utter.onend = () => setStatus(STATUS.IDLE);
      } else {
        setStatus(STATUS.IDLE);
      }
    } catch (err) {
      const msg = getErrorMessage(err, err.message || "Network error");
      pushMessage({ role: "assistant", content: msg, error: true });
      setErrorMessage(msg);
      setStatus(STATUS.ERROR);
    }
  };

  // Recognition is set up once; this keeps its result handler on the latest render.
  const onTranscript = useEffectEvent(async (transcript) => {
    pushMessage({ role: "user", content: transcript });
    await callGemini(transcript);
  });

  useEffect(() => {
    const SR = getSpeechRecognition();
    if (!SR) return;
    const recognition = new SR();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-IN";

    recognition.onstart = () => setStatus(STATUS.LISTENING);
    recognition.onerror = (e) => {
      setStatus(STATUS.ERROR);
      setErrorMessage(e.error || "Speech recognition error");
    };
    recognition.onend = () => {
      setStatus((s) => (s === STATUS.LISTENING ? STATUS.IDLE : s));
    };
    recognition.onresult = (e) => {
      onTranscript(e.results[0][0].transcript);
    };

    recognitionRef.current = recognition;
    return () => {
      recognition.onstart = recognition.onerror = recognition.onend = recognition.onresult = null;
      try { recognition.abort(); } catch { /* not running */ }
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages, status]);

  // Escape closes the panel, like any other popover.
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const handleMicClick = () => {
    if (!recognitionRef.current) return;
    if (status === STATUS.LISTENING) {
      recognitionRef.current.stop();
      return;
    }
    if (status === STATUS.SPEAKING) {
      window.speechSynthesis.cancel();
      setStatus(STATUS.IDLE);
      return;
    }
    setErrorMessage("");
    if (status === STATUS.ERROR) setStatus(STATUS.IDLE);
    try {
      recognitionRef.current.start();
    } catch {/* already running */}
  };

  const handleClear = () => {
    setMessages([]);
    setErrorMessage("");
    setStatus(STATUS.IDLE);
    window.speechSynthesis?.cancel();
  };

  const meta = STATUS_META[status];
  const messageCount = messages.length;

  const counter = useMemo(
    () => String(messageCount).padStart(3, "0"),
    [messageCount]
  );

  return (
    <>
      {/* Trigger lives in the top bar, so it never sits over page content. */}
      <button
        type="button"
        className={[
          "va-trigger",
          open && "is-open",
          status === STATUS.LISTENING && "is-live",
        ].filter(Boolean).join(" ")}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Voice assistant"
      >
        <Icon name="mic" />
        <span className="va-trigger__label">Ask AI</span>
        {status === STATUS.LISTENING && <span className="va-trigger__beacon" aria-hidden="true" />}
      </button>

      {/* Panel */}
      {open && (
        <section className="va-panel" role="dialog" aria-label="CDB AI">

          <header className="va-head">
            <div className="va-head__brand">
              <span className="va-head__rule" aria-hidden="true" />
              <div>
                <div className="va-head__name">
                  CDB assistant
                </div>
                <div className="va-head__meta">
                  <span className={`va-status va-status--${meta.tone}`}>
                    <span className="va-status__dot" aria-hidden="true" />
                    <span className="va-status__label">{meta.label}</span>
                    {status === STATUS.LISTENING && <Waveform />}
                  </span>
                  <span className="va-head__sep">·</span>
                  <span className="va-head__counter">{counter} TURNS</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              className="va-iconbtn"
              onClick={() => setOpen(false)}
              aria-label="Close panel"
            >
              <Icon name="x" className="va-iconbtn__icon" />
            </button>
          </header>

          {/* Transcript */}
          <div className="va-log" ref={logRef}>
            {messages.length === 0 ? (
              <div className="va-empty">
                <h3 className="va-empty__title">Awaiting input.</h3>
                <p className="va-empty__body">
                  Press the microphone below and speak naturally. Each turn is
                  recorded with a timestamp.
                </p>
              </div>
            ) : (
              <ol className="va-turns">
                {messages.map((m, i) => (
                  <li
                    key={i}
                    className={[
                      "va-turn",
                      `va-turn--${m.role}`,
                      m.error && "va-turn--error",
                    ].filter(Boolean).join(" ")}
                  >
                    <div className="va-turn__head">
                      <span className="va-turn__bar" aria-hidden="true" />
                      <span className="va-turn__who">
                        {m.role === "user" ? "YOU" : "CDB"}
                      </span>
                      <span className="va-turn__time">{m.time}</span>
                    </div>
                    <p className="va-turn__body">{m.content}</p>
                  </li>
                ))}
                {status === STATUS.THINKING && (
                  <li className="va-turn va-turn--assistant va-turn--ghost">
                    <div className="va-turn__head">
                      <span className="va-turn__bar" aria-hidden="true" />
                      <span className="va-turn__who">CDB</span>
                      <span className="va-turn__time">{timestamp()}</span>
                    </div>
                    <div className="va-typing" aria-label="Thinking">
                      <span /><span /><span />
                    </div>
                  </li>
                )}
              </ol>
            )}
          </div>

          {errorMessage && status === STATUS.ERROR && (
            <div className="va-banner" role="alert">
              <span className="va-banner__label">ERR</span>
              <span className="va-banner__text">{errorMessage}</span>
            </div>
          )}

          {/* Composer */}
          <footer className="va-foot">
            <button
              type="button"
              className={[
                "va-mic",
                status === STATUS.LISTENING && "va-mic--live",
                (!supported || status === STATUS.THINKING) && "va-mic--disabled",
              ].filter(Boolean).join(" ")}
              onClick={handleMicClick}
              disabled={!supported || status === STATUS.THINKING}
              aria-label={status === STATUS.LISTENING ? "Stop" : "Start"}
            >
              {status === STATUS.LISTENING
                ? <Icon name="stop" className="va-mic__icon" />
                : <Icon name="mic" className="va-mic__icon" />}
            </button>

            <div className="va-foot__hint">
              <div className="va-foot__primary">
                {!supported
                  ? "Speech not supported"
                  : status === STATUS.LISTENING
                  ? "Tap to stop"
                  : status === STATUS.THINKING
                  ? "Working…"
                  : status === STATUS.SPEAKING
                  ? "Tap to interrupt"
                  : "Tap to speak"}
              </div>
              <div className="va-foot__sub">
                <Icon name="arrowRight" className="va-foot__arrow" />
                {messageCount === 0 ? "First turn" : `Turn ${messageCount + 1}`}
              </div>
            </div>

            <button
              type="button"
              className="va-iconbtn va-iconbtn--ghost"
              onClick={handleClear}
              disabled={messageCount === 0}
              aria-label="Clear transcript"
              title="Clear transcript"
            >
              <Icon name="trash" className="va-iconbtn__icon" />
            </button>
          </footer>
        </section>
      )}
    </>
  );
};

const Waveform = () => (
  <span className="va-wave" aria-hidden="true">
    <i /><i /><i /><i /><i />
  </span>
);

export default VoiceAssistant;
