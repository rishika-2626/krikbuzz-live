export {};

declare global {
  interface KrikbuzzSpeechRecognitionResult {
    readonly isFinal: boolean;

    readonly [index: number]: {
      readonly transcript: string;
      readonly confidence: number;
    };
  }

  interface KrikbuzzSpeechRecognitionEvent
    extends Event {
    readonly resultIndex: number;

    readonly results: {
      readonly length: number;

      readonly [index: number]:
        KrikbuzzSpeechRecognitionResult;
    };
  }

  interface KrikbuzzSpeechRecognitionErrorEvent
    extends Event {
    readonly error: string;
    readonly message: string;
  }

  interface KrikbuzzSpeechRecognition {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    maxAlternatives: number;

    onstart: (() => void) | null;
    onend: (() => void) | null;

    onresult:
      | ((event: KrikbuzzSpeechRecognitionEvent) => void)
      | null;

    onerror:
      | ((event: KrikbuzzSpeechRecognitionErrorEvent) => void)
      | null;

    start(): void;
    stop(): void;
    abort(): void;
  }

  interface Window {
    SpeechRecognition?: new () =>
      KrikbuzzSpeechRecognition;

    webkitSpeechRecognition?: new () =>
      KrikbuzzSpeechRecognition;
  }
}