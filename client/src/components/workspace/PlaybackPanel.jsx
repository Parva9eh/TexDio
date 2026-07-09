import musicIcon from "../../assets/icons/music-note.svg";
import AudioPlayer from "../AudioPlayer.jsx";
import CheckmarkBurst from "../CheckmarkBurst.jsx";
import ExportDownloads from "../ExportDownloads.jsx";

export default function PlaybackPanel({
  loading,
  isGeneratingFile,
  voice,
  editableText,
  voicePreviewApiEnabled,
  audioGenerated,
  showListen,
  listenUrl,
  showListenCheck,
  showAudioCheck,
  audioUrl,
  exportLinks,
  shareUrl,
  shareLoading,
  generateLoadingMessage,
  generateRef,
  onListen,
  onGenerate,
  onShare,
}) {
  return (
    <div className="generate-audio">
      <div className="generate-audio__actions">
        <button
          type="button"
          className="btn btn-secondary generate-audio__listen"
          onClick={onListen}
          disabled={loading || !voice || !editableText.trim()}
        >
          Listen to text
          <CheckmarkBurst show={showListenCheck} />
        </button>
        <button
          ref={generateRef}
          type="button"
          className="btn btn-primary generate-audio__btn"
          onClick={onGenerate}
          disabled={loading || !voice || !editableText.trim()}
        >
          <img src={musicIcon} alt="" aria-hidden="true" />
          Generate audio file
          <CheckmarkBurst show={showAudioCheck} />
        </button>
      </div>

      {isGeneratingFile && generateLoadingMessage && (
        <div
          className="loading-inline generate-audio__loading"
          role="status"
          aria-live="polite"
        >
          <div className="spinner" aria-hidden="true" />
          {generateLoadingMessage}
        </div>
      )}

      {!audioGenerated && !isGeneratingFile && !showListen && (
        <p className="generate-audio__hint">
          Listen plays your full text in the browser. If you generate with the
          same text and voice, TexDio reuses that audio — no second synthesis
          call.
          {voicePreviewApiEnabled
            ? " The player above uses a bundled sample until you click Preview voice for your selected language and voice."
            : " The player above uses a bundled sample — Preview voice is inactive in this demo."}
        </p>
      )}

      {showListen && listenUrl && !audioGenerated && (
        <div className="playback-panel playback-panel--listen">
          <p className="playback-panel__label">
            Full text playback (not saved)
            <CheckmarkBurst show={showListenCheck} />
          </p>
          <AudioPlayer src={listenUrl} label="Listen to full text" />
        </div>
      )}

      {audioGenerated && !isGeneratingFile && (
        <div className="playback-panel playback-panel--generated">
          <p className="playback-panel__label">
            Generated audio file
            <CheckmarkBurst show={showAudioCheck} />
          </p>
          <AudioPlayer key={audioUrl} src={audioUrl} label="Generated audio" />
          <ExportDownloads links={exportLinks} />
          <div className="share-row">
            <button
              type="button"
              className="btn btn-secondary btn--compact"
              onClick={onShare}
              disabled={shareLoading}
            >
              {shareLoading ? "Creating link…" : "Copy share link"}
            </button>
            {shareUrl && (
              <span className="share-row__url" title={shareUrl}>
                <CheckmarkBurst show /> Link copied (24h)
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
