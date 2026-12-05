interface RecognitionResult {
  readonly [index: number]: { transcript: string };
}

export interface PhraseRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart?: (() => void) | null;
  onresult: ((event: { results: ArrayLike<RecognitionResult> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionConstructor = new () => PhraseRecognition;

// ブラウザ対応判定と API 取得
export function getSpeechRecognition() {
  if (typeof window === 'undefined') return undefined;
  const speechWindow = window as Window & {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
}

// 安全な停止（リスナーを外してから中断してゾンビイベントを防ぐ）
export function abortRecognition(recognition: PhraseRecognition | null) {
  if (!recognition) return;
  recognition.onstart = null;
  recognition.onresult = null;
  recognition.onend = null;
  recognition.onerror = null;
  recognition.abort();
}
