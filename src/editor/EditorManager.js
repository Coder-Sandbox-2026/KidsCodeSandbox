/**
 * EditorManager.js – Sets up Monaco Editor with JS highlighting, autocomplete,
 * and the kid-friendly theme.
 */
import './monacoEnv.js';
import * as monaco from 'monaco-editor';
import { typescript as monacoTypescript } from 'monaco-editor';
import { registerAutocomplete, bindOptionSuggestionScope } from './AutocompleteProvider.js';
import { GAME_API_DTS } from './gameApiTypes.js';
import { bindHoverDisclosureLayout } from './hoverLayout.js';
import { replaceAcceptedWaypointPosition, replaceAcceptedDronePosition } from './completionEngine.js';



const typescript = monacoTypescript || monaco.languages?.typescript;
const KID_CODE_URI = monaco.Uri.parse('file:///kids-code.js');
const API_LIB_PATH = 'file:///kids-code-api.d.ts';
const COMPLETION_INFERENCE_URI = monaco.Uri.parse('file:///kids-code-completion-inference.js');

function getCompletionInferenceModel() {
  return monaco.editor.getModel(COMPLETION_INFERENCE_URI)
    ?? monaco.editor.createModel('', 'javascript', COMPLETION_INFERENCE_URI);
}

if (typescript?.javascriptDefaults) {
  const js = typescript.javascriptDefaults;
  const ts = typescript.typescriptDefaults;
  // Custom API entries keep their Code Coach insertion templates. The same
  // worker supplies receiver-specific member names to AutocompleteProvider.
  // Its built-in completion UI stays off so each member has one insert template.
  const modeConfiguration = {
    ...js.modeConfiguration,
    completionItems: false,
  };
  js.setModeConfiguration(modeConfiguration);
  ts.setModeConfiguration({
    ...ts.modeConfiguration,
    completionItems: false,
  });
  const compilerOptions = {
    allowNonTsExtensions: true,
    allowJs: true,
    checkJs: true,
    noLib: false,
    noEmit: true,
    target: typescript.ScriptTarget.ESNext,
    module: typescript.ModuleKind.ESNext,
    lib: ['es2020'],
  };
  js.setCompilerOptions(compilerOptions);
  ts.setCompilerOptions(compilerOptions);
  js.setDiagnosticsOptions({
    noSemanticValidation: false,
    noSyntaxValidation: false,
    noSuggestionDiagnostics: false,
  });
  ts.setDiagnosticsOptions({
    noSemanticValidation: false,
    noSyntaxValidation: false,
  });
  js.setEagerModelSync(true);
  ts.setEagerModelSync(true);
  js.addExtraLib(GAME_API_DTS, API_LIB_PATH);
  ts.addExtraLib(GAME_API_DTS, API_LIB_PATH);
}

const DEFAULT_CODE = `// 🎮 Welcome to Kids Code 3D!
// Write your JavaScript code below, then press ▶ Run!
`;

export class EditorManager {
  constructor(container, completionContext = {}) {
    let waypointPositionCommandId = null;
    let dronePositionCommandId = null;
    registerAutocomplete(monaco, { ...completionContext,
      getJavaScriptWorker: () => typescript?.getJavaScriptWorker?.(),
      getInferenceModel: getCompletionInferenceModel,
      getWaypointPositionCommandId: () => waypointPositionCommandId,
      getDronePositionCommandId: () => dronePositionCommandId });
    monaco.editor.defineTheme('kidsDark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6a9955', fontStyle: 'italic' },
        { token: 'string', foreground: 'ce9178' },
        { token: 'keyword', foreground: 'c586c0' },
        { token: 'number', foreground: 'b5cea8' },
      ],
      colors: {
        'editor.background': '#1e1e2e',
        'editor.foreground': '#cdd6f4',
        'editorCursor.foreground': '#f5e0dc',
        'editor.lineHighlightBackground': '#2a2a3e',
        'editor.selectionBackground': '#44475a',
        'editorSuggestWidget.background': '#1e1e2e',
        'editorSuggestWidget.border': '#45475a',
        'editorSuggestWidget.selectedBackground': '#45475a',
        'editorHoverWidget.background': '#1e1e2e',
        'editorHoverWidget.border': '#45475a',
      },
    });

    const code = this._loadSaved() || DEFAULT_CODE;
    let model = monaco.editor.getModel(KID_CODE_URI);
    if (model) model.setValue(code);
    else model = monaco.editor.createModel(code, 'javascript', KID_CODE_URI);

    this.editor = monaco.editor.create(container, {
      model,
      theme: 'kidsDark',
      fontSize: 15,
      lineNumbers: 'on',
      minimap: { enabled: false },
      automaticLayout: true,
      scrollBeyondLastLine: false,
      tabSize: 2,
      wordWrap: 'on',
      fixedOverflowWidgets: true,
      suggestOnTriggerCharacters: true,
      inlineSuggest: { showToolbar: 'never' },
      quickSuggestions: { other: 'on', comments: 'off', strings: 'on' },
      quickSuggestionsDelay: 0,
      wordBasedSuggestions: 'currentDocument',
      snippetSuggestions: 'inline',
      snippetsPreventQuickSuggestions: false,
      tabCompletion: 'on',
      acceptSuggestionOnCommitCharacter: true,
      acceptSuggestionOnEnter: 'on',
      parameterHints: { enabled: true },
      hover: { enabled: true, delay: 200, sticky: true, hidingDelay: 300 },
      bracketPairColorization: { enabled: true },
      autoClosingBrackets: 'always',
      autoClosingQuotes: 'always',
      matchBrackets: 'always',
      suggest: {
        showWords: true,
        showFunctions: true,
        showSnippets: true,
        showKeywords: true,
        preview: true,
        snippetsPreventQuickSuggestions: false,
        filterGraceful: true,
        localityBonus: true,
      },
    });
    this._waypointPositionCommandId = this.editor.addCommand(0, () => {
      replaceAcceptedWaypointPosition(this.editor, completionContext.getPlayerPosition);
    });
    waypointPositionCommandId = this._waypointPositionCommandId;
    this._dronePositionCommandId = this.editor.addCommand(0, () => {
      replaceAcceptedDronePosition(this.editor, completionContext.getDroneSpawnPosition);
    });
    dronePositionCommandId = this._dronePositionCommandId;
    bindOptionSuggestionScope(this.editor);
    bindHoverDisclosureLayout(this.editor);
  }

  getCode() {
    return this.editor.getValue();
  }

  setCode(code) {
    this.editor.setValue(code);
  }

  highlightError(lineNumber) {
    if (!lineNumber) return;
    this._clearDecorations();
    this._decorations = this.editor.deltaDecorations([], [{
      range: new monaco.Range(lineNumber, 1, lineNumber, 1),
      options: {
        isWholeLine: true,
        className: 'error-line',
        glyphMarginClassName: 'error-glyph',
      },
    }]);
  }

  _clearDecorations() {
    if (this._decorations) {
      this.editor.deltaDecorations(this._decorations, []);
      this._decorations = null;
    }
  }

  save() {
    localStorage.setItem('kidscode3d_code', this.editor.getValue());
  }

  _loadSaved() {
    return localStorage.getItem('kidscode3d_code');
  }
}
