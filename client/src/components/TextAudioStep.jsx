import { useJobWorkspace } from "../hooks/useJobWorkspace.js";
import AudioPlayer from "./AudioPlayer.jsx";
import StatusMessage from "./StatusMessage.jsx";
import LanguageVoiceBar from "./workspace/LanguageVoiceBar.jsx";
import TextWorkspace from "./workspace/TextWorkspace.jsx";
import PlaybackPanel from "./workspace/PlaybackPanel.jsx";

/**
 * Step 2 composition root: language/voice, text review, and audio export.
 * State lives in useJobWorkspace (reducer); this file only composes UI.
 */
export default function TextAudioStep({
  job,
  regions,
  demoLimits,
  onError,
  statusMessage,
  onClearStatus,
}) {
  const ws = useJobWorkspace({
    job,
    regions,
    demoLimits,
    onError,
    statusMessage,
    onClearStatus,
  });

  const { state, handlers, generateRef } = ws;

  return (
    <div className="language-select panel-enter">
      <p className="language-hint" role="status">
        {ws.languageHint}
      </p>

      <LanguageVoiceBar
        languages={ws.languages}
        voices={ws.voices}
        language={state.language}
        voice={state.voice}
        loading={ws.loading}
        voicePreviewApiEnabled={ws.voicePreviewApiEnabled}
        onLanguageChange={handlers.onLanguageChange}
        onVoiceChange={handlers.handleVoiceChange}
        onPreviewVoice={handlers.handlePreviewVoice}
      />

      {ws.showTopLoading && ws.topLoadingMessage && (
        <div className="loading-inline" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          {ws.topLoadingMessage}
        </div>
      )}

      <StatusMessage message={ws.displayStatus} />

      <div className="voice-preview-mini voice-preview-mini--top">
        <p className="voice-preview-mini__label">{state.previewLabel}</p>
        <AudioPlayer
          key={state.previewPlayerKey}
          compact
          src={state.previewSrc}
          label="Voice preview"
        />
      </div>

      <TextWorkspace
        imageSrc={ws.imageSrc}
        editableText={state.editableText}
        stats={ws.stats}
        maxTextChars={ws.maxTextChars}
        showConfidence={state.showConfidence}
        ocrWords={state.job.ocrWords}
        textDirty={state.textDirty}
        loading={ws.loading}
        copyLabel={state.copyLabel}
        showCopyCheck={state.showCopyCheck}
        wordPronunciationEnabled={ws.wordPronunciationEnabled}
        pronouncingWord={state.pronouncingWord}
        onTextChange={handlers.onTextChange}
        onToggleConfidence={handlers.toggleConfidence}
        onCopy={handlers.handleCopy}
        onApplyText={handlers.handleApplyText}
        onWordClick={handlers.handleWordClick}
      />

      <PlaybackPanel
        loading={ws.loading}
        isGeneratingFile={ws.isGeneratingFile}
        voice={state.voice}
        editableText={state.editableText}
        voicePreviewApiEnabled={ws.voicePreviewApiEnabled}
        audioGenerated={state.audioGenerated}
        showListen={state.showListen}
        listenUrl={state.listenUrl}
        showListenCheck={state.showListenCheck}
        showAudioCheck={state.showAudioCheck}
        audioUrl={ws.exportLinks.audio}
        exportLinks={ws.exportLinks}
        shareUrl={state.shareUrl}
        shareLoading={state.shareLoading}
        generateLoadingMessage={ws.generateLoadingMessage}
        generateRef={generateRef}
        onListen={handlers.handleListenToText}
        onGenerate={handlers.handleGenerateAudio}
        onShare={handlers.handleShare}
      />
    </div>
  );
}
