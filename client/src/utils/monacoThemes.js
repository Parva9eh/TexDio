/** TexDio-themed Monaco palettes aligned with tokens.css / dark overrides. */
export const TEXDIO_MONACO_THEMES = {
  light: "texdio-light",
  dark: "texdio-dark",
};

let themesRegistered = false;

export function registerTexdioMonacoThemes(monaco) {
  if (themesRegistered) return;
  themesRegistered = true;

  monaco.editor.defineTheme(TEXDIO_MONACO_THEMES.light, {
    base: "vs",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#e3f2fd",
      "editor.foreground": "#1a237e",
      "editorLineNumber.foreground": "#5c6bc0",
      "editorLineNumber.activeForeground": "#3949ab",
      "editor.selectionBackground": "#c5cae966",
      "editor.inactiveSelectionBackground": "#c5cae933",
      "editorCursor.foreground": "#1a237e",
      "editorWidget.background": "#ffffff",
      "editorWidget.border": "#c5cae9",
      "input.background": "#ffffff",
      "input.border": "#c5cae9",
      "focusBorder": "#3949ab",
    },
  });

  monaco.editor.defineTheme(TEXDIO_MONACO_THEMES.dark, {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#0d1117",
      "editor.foreground": "#e8eaf6",
      "editorLineNumber.foreground": "#9fa8da",
      "editorLineNumber.activeForeground": "#c5cae9",
      "editor.selectionBackground": "#3949ab66",
      "editor.inactiveSelectionBackground": "#3949ab33",
      "editorCursor.foreground": "#e8eaf6",
      "editorWidget.background": "#161b22",
      "editorWidget.border": "#30363d",
      "input.background": "#161b22",
      "input.border": "#30363d",
      "focusBorder": "#5c6bc0",
    },
  });
}