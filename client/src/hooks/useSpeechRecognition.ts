import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

interface SpeechRecognitionOptions {
  onTranscript: (transcript: string) => void;
  enabled: boolean;
  language?: string;
}

function getErrorMessage(error: string): string {
  switch (error) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone or speech recognition permission was denied.";

    case "no-speech":
      return "No speech was detected. Please try again.";

    case "audio-capture":
      return "No microphone is available.";

    case "network":
      return "Speech recognition encountered a network error.";

    case "language-not-supported":
      return "The selected speech language is not supported.";

    default:
      return "Voice input failed. You can still type your question.";
  }
}

export function useSpeechRecognition({
  onTranscript,
  enabled,
  language = "en-IN",
}: SpeechRecognitionOptions) {
  const [listening, setListening] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);
// Reset listening state when voice input is disabled.
  if (!enabled && listening) {
    setListening(false);
  }

  const recognitionRef =
    useRef<KrikbuzzSpeechRecognition | null>(null);

  const transcriptCallbackRef =
    useRef(onTranscript);

  const supported =
    typeof window !== "undefined" &&
    Boolean(
      window.SpeechRecognition ||
      window.webkitSpeechRecognition
    );

  useEffect(() => {
    transcriptCallbackRef.current = onTranscript;
  }, [onTranscript]);

  const abortRecognition = useCallback(() => {
  const recognition = recognitionRef.current;

  recognitionRef.current = null;

  if (recognition) {
    recognition.onstart = null;
    recognition.onend = null;
    recognition.onresult = null;
    recognition.onerror = null;

    try {
      recognition.abort();
    } catch {
      // Recognition may already have ended.
    }
  }
}, []);

const cancelListening = useCallback(() => {
  abortRecognition();
  setListening(false);
}, [abortRecognition]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      cancelListening();
    }
  }, [cancelListening]);

  const startListening = useCallback(() => {
    if (!enabled || recognitionRef.current) {
      return;
    }

    setError(null);

    const Recognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!Recognition) {
      setError(
        "Voice input is not supported in this browser."
      );
      return;
    }

    if (!window.isSecureContext) {
      setError(
        "Voice input requires a secure HTTPS connection."
      );
      return;
    }

    try {
      const recognition = new Recognition();

      recognition.lang = language;
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognitionRef.current = recognition;

      recognition.onstart = () => {
        if (recognitionRef.current === recognition) {
          setListening(true);
        }
      };

      recognition.onresult = (event) => {
        if (recognitionRef.current !== recognition) {
          return;
        }

        const parts: string[] = [];

        for (
          let i = 0;
          i < event.results.length;
          i++
        ) {
          const result = event.results[i];

          if (result.isFinal) {
            parts.push(result[0].transcript);
          }
        }

        const transcript = parts.join(" ").trim();

        if (transcript) {
          transcriptCallbackRef.current(transcript);
        }
      };

      recognition.onerror = (event) => {
        if (recognitionRef.current !== recognition) {
          return;
        }

        if (event.error !== "aborted") {
          setError(getErrorMessage(event.error));
        }

        cancelListening();
      };

      recognition.onend = () => {
        if (recognitionRef.current !== recognition) {
          return;
        }

        recognitionRef.current = null;
        setListening(false);
      };

      setListening(true);
      recognition.start();
    } catch {
      cancelListening();

      setError(
        "Unable to start voice input. Please check your microphone permissions."
      );
    }
  }, [enabled, language, cancelListening]);

 // Stop recognition if the user becomes ineligible.
useEffect(() => {
  if (!enabled) {
    abortRecognition();
  }
}, [enabled, abortRecognition]);

// Release microphone resources on unmount.
useEffect(() => {
  return () => {
    abortRecognition();
  };
}, [abortRecognition]);

  return {
    supported,
    listening,
    error,
    startListening,
    stopListening,
    cancelListening,
  };
}