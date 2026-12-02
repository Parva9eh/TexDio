import { useCallback, useMemo, useRef } from "react";
import Editor from "@monaco-editor/react";
import { useTheme } from "../utils/theme.jsx";
import {
  registerTexdioMonacoThemes,
  TEXDIO_MONACO_THEMES,
} from "../utils/monacoThemes.js";

const BASE_EDITOR_OPTIONS = {
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  wordWrap: "on",
  wrappingStrategy: "advanced",
  lineNumbers: "off",
  glyphMargin: false,
  folding: false,
  lineDecorationsWidth: 8,
  lineNumbersMinChars: 0,
  renderLineHighlight: "none",
  overviewRulerLanes: 0,
  hideCursorInOverviewRuler: true,
  overviewRulerBorder: false,
  scrollbar: {
    vertical: "auto",
    horizontal: "auto",
    useShadows: false,
  },
  fontFamily:
    '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
  fontSize: 17,
  lineHeight: 26,
  padding: { top: 12, bottom: 12 },
  automaticLayout: true,
  tabSize: 2,
  insertSpaces: true,
  accessibilitySupport: "on",
  quickSuggestions: false,
  suggestOnTriggerCharacters: false,
  acceptSuggestionOnEnter: "off",
  links: false,
  contextmenu: true,
};

function dispatchGenerateShortcut() {
  const isMac =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad|iPod/.test(navigator.platform);
  window.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Enter",
      code: "Enter",
      ctrlKey: !isMac,
      metaKey: isMac,
      bubbles: true,
    })
  );
}

export default function MonacoTextEditor({
  id,
  className = "",
  value,
  onChange,
  ariaLabel,
  placeholder,
  maxChars,
  fill = false,
  minHeight = 180,
}) {
  const { theme } = useTheme();
  const monacoTheme =
    theme === "dark" ? TEXDIO_MONACO_THEMES.dark : TEXDIO_MONACO_THEMES.light;
  const containerRef = useRef(null);
  const showPlaceholder = Boolean(placeholder) && !value;

  const options = useMemo(
    () => ({
      ...BASE_EDITOR_OPTIONS,
      ariaLabel: ariaLabel ?? undefined,
    }),
    [ariaLabel]
  );

  const handleChange = useCallback(
    (nextValue) => {
      let text = nextValue ?? "";
      if (maxChars != null && text.length > maxChars) {
        text = text.slice(0, maxChars);
      }
      onChange(text);
    },
    [maxChars, onChange]
  );

  const handleBeforeMount = useCallback((monaco) => {
    registerTexdioMonacoThemes(monaco);
  }, []);

  const handleMount = useCallback((editor, monaco) => {
    editor.addAction({
      id: "texdio-ctrl-enter-pass-through",
      label: "Pass Ctrl+Enter to app shortcuts",
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
      run: () => {
        dispatchGenerateShortcut();
      },
    });
  }, []);

  const wrapperClass = [
    "monaco-text-editor",
    fill ? "monaco-text-editor--fill" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const editorHeight = fill ? "100%" : `${minHeight}px`;

  return (
    <div
      ref={containerRef}
      id={id}
      className={wrapperClass}
      data-fill={fill ? "true" : "false"}
    >
      {showPlaceholder && (
        <p className="monaco-text-editor__placeholder" aria-hidden="true">
          {placeholder}
        </p>
      )}
      <div className="monaco-text-editor__surface">
        <Editor
          language="plaintext"
          value={value}
          theme={monacoTheme}
          options={options}
          onChange={handleChange}
          beforeMount={handleBeforeMount}
          onMount={handleMount}
          height={editorHeight}
          loading={
            <div className="monaco-text-editor__loading" role="status">
              Loading editor…
            </div>
          }
        />
      </div>
    </div>
  );
}