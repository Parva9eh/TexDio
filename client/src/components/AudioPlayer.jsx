import { useEffect, useRef, useState } from "react";

const SPEEDS = [0.75, 1, 1.25, 2];

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export default function AudioPlayer({ src, label = "Generated audio", compact = false }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setSpeed(1);
  }, [src]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed, src]);

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play();
      setPlaying(true);
    } else {
      audio.pause();
      setPlaying(false);
    }
  }

  function handleSeek(e) {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    audio.currentTime = ratio * duration;
  }

  const progress = duration ? (currentTime / duration) * 100 : 0;

  return (
    <div
      className={`custom-audio${compact ? " custom-audio--compact" : ""}`}
      aria-label={label}
    >
      <audio
        ref={audioRef}
        src={src}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => setPlaying(false)}
      />
      <button
        type="button"
        className="custom-audio__play"
        onClick={togglePlay}
        aria-label={playing ? "Pause audio" : "Play audio"}
      >
        {playing ? "❚❚" : "▶"}
      </button>
      <div className="custom-audio__body">
        <div
          className="custom-audio__track"
          onClick={handleSeek}
          role="slider"
          aria-valuemin={0}
          aria-valuemax={duration}
          aria-valuenow={currentTime}
          aria-label="Audio progress"
          tabIndex={0}
          onKeyDown={(e) => {
            const audio = audioRef.current;
            if (!audio) return;
            if (e.key === "ArrowRight") audio.currentTime += 5;
            if (e.key === "ArrowLeft") audio.currentTime -= 5;
          }}
        >
          <div
            className="custom-audio__progress"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="custom-audio__meta">
          <div className="custom-audio__time">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
          {!compact && (
            <div className="custom-audio__speeds" role="group" aria-label="Playback speed">
              {SPEEDS.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`custom-audio__speed${speed === value ? " active" : ""}`}
                  onClick={() => setSpeed(value)}
                  aria-pressed={speed === value}
                >
                  {value}×
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}