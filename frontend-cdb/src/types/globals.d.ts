// Browser APIs the DOM lib does not declare yet (Web Speech recognition is still prefixed in Chrome).
interface Window {
  SpeechRecognition?: new () => any;
  webkitSpeechRecognition?: new () => any;
}
