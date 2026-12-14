/**
 * Registers Monaco completion items and hover docs for the kid API.
 *
 * Range (what Monaco replaces) comes from the current word.
 * Insert text (what Code Coach writes into that range) comes from
 * apiCompletions metadata via the completion engine.
 */
import { appSettings } from '../settings/appSettings.js';
import {
  API_DOCS,
  KEYWORD_DOCS,
  CONSOLE_DOCS,
  MEMBER_DOCS,
  PLAYER_DOCS,
  findHoverEntry,
} from './apiCompletions.js';
import { buildCompletion, completionSourceContext, wordRangeFromMonaco, optionContext, currentPositionText, withCurrentPosition, globalNameMatchRank } from './completionEngine.js';
import { buildHover } from './hoverDocs.js';
import { latestReceiverAssignment } from './receiverAnalysis.js';

const REGISTERED_PROVIDERS = new WeakMap();

/** Resolve member names through Monaco's existing TypeScript language service. */
export function createMonacoMemberNameResolver(getJavaScriptWorker, getInferenceModel) {
  let workerFactoryPromise;
  let inferenceQueue = Promise.resolve();
  return async (model, position, token, range) => {
    if (typeof getJavaScriptWorker !== 'function' || !model?.uri || !model.getOffsetAt) return null;
    try {
      workerFactoryPromise ??= Promise.resolve(getJavaScriptWorker()).catch(() => null);
      const workerFactory = await workerFactoryPromise;
      if (!workerFactory || token?.isCancellationRequested) return null;
      const worker = await workerFactory(model.uri);
      if (!worker || token?.isCancellationRequested) return null;
      const result = await worker.getCompletionsAtPosition(
        model.uri.toString(), model.getOffsetAt(position),
      );
      if (token?.isCancellationRequested) return null;
      const names = new Set((result?.entries ?? []).map(entry => entry.name)
        .filter(name => typeof name === 'string'));
      const reassignment = latestReceiverAssignment(model, position, range);
      if (!reassignment || typeof getInferenceModel !== 'function') return names;

      const inferenceTask = inferenceQueue.then(async () => {
        if (token?.isCancellationRequested) return null;
        const inferenceModel = getInferenceModel();
        if (!inferenceModel?.setValue || !inferenceModel.uri) return new Set();
        const syntheticPrefix = `(${reassignment.rightText}).`;
        const source = model.getValue();
        inferenceModel.setValue(source.slice(0, reassignment.receiverStart)
          + syntheticPrefix + source.slice(reassignment.memberEnd));
        if (token?.isCancellationRequested) return null;
        const inferenceWorker = await workerFactory(inferenceModel.uri);
        const inferencePosition = reassignment.receiverStart + syntheticPrefix.length;
        const inferred = await inferenceWorker?.getCompletionsAtPosition(
          inferenceModel.uri.toString(), inferencePosition,
        );
        if (token?.isCancellationRequested) return null;
        return new Set((inferred?.entries ?? []).map(entry => entry.name)
          .filter(name => typeof name === 'string'));
      });
      inferenceQueue = inferenceTask.then(() => undefined, () => undefined);
      return inferenceTask;
    } catch {
      // An unresolved receiver must not fall back to the mixed member catalog.
      return null;
    }
  };
}

function isMemberCompletionContext(source) {
  const context = completionSourceContext(source);
  return Boolean(context && /(?:\?\.|\.)\s*[\w$]*$/.test(context.masked));
}

/** Keep Monaco's document words out of authoritative API property lists. */
export function bindOptionSuggestionScope(editor) {
  const normal = editor.getRawOptions().wordBasedSuggestions ?? 'currentDocument';
  let exclusive = false;
  const update = () => {
    const model = editor.getModel();
    const position = editor.getPosition();
    const source = model && position ? model.getValueInRange({
      startLineNumber: 1, startColumn: 1,
      endLineNumber: position.lineNumber, endColumn: position.column,
    }) : null;
    // API option/member lists are authoritative; never mix in document words.
    const next = source != null && (optionContext(source, API_DOCS, PLAYER_DOCS) !== null
      || isMemberCompletionContext(source));
    if (next !== exclusive) {
      exclusive = next;
      editor.updateOptions({ wordBasedSuggestions: exclusive ? 'off' : normal });
    }
  };
  const listeners = [editor.onDidChangeCursorPosition(update),
    editor.onDidChangeModelContent(update), editor.onDidChangeModel(update)];
  editor.onDidDispose(() => listeners.forEach(listener => listener.dispose()));
  update();
}

export function registerAutocomplete(monaco, options = {}) {
  const languages = monaco.languages;
  let state = REGISTERED_PROVIDERS.get(languages);
  if (state) {
    state.options = options;
    const languageServiceResolver = options.resolveTypeNames
      ?? (options.getJavaScriptWorker
        ? createMonacoMemberNameResolver(options.getJavaScriptWorker, options.getInferenceModel)
        : state.resolveTypeNames);
    state.resolveTypeNames = languageServiceResolver;
    state.resolveMemberNames = options.resolveMemberNames ?? languageServiceResolver;
    state.resolveOptionNames = options.resolveOptionNames ?? languageServiceResolver;
    return state;
  }
  const languageServiceResolver = options.resolveTypeNames
    ?? (options.getJavaScriptWorker
      ? createMonacoMemberNameResolver(options.getJavaScriptWorker, options.getInferenceModel)
      : null);
  state = {
    options,
    resolveTypeNames: languageServiceResolver,
    resolveMemberNames: options.resolveMemberNames ?? languageServiceResolver,
    resolveOptionNames: options.resolveOptionNames ?? languageServiceResolver,
  };
  REGISTERED_PROVIDERS.set(languages, state);
  const kindMap = {
    Function: monaco.languages.CompletionItemKind.Function,
    Method: monaco.languages.CompletionItemKind.Method,
    Property: monaco.languages.CompletionItemKind.Property,
    Keyword: monaco.languages.CompletionItemKind.Keyword,
  };

  function toSuggestion(item, range, monacoApi, line, playerPosition) {
    const { getPlayerPosition, getWaypointPositionCommandId, getDronePositionCommandId } = state.options;
    const built = buildCompletion(item, {
      level: appSettings.get('codeCoach'),
      line,
      wordStartColumn: range.startColumn,
      wordEndColumn: range.endColumn,
    });
    const waypointPositionCompletion = item.currentPositionAtAccept === true;
    const dronePositionCompletion = item.currentDronePositionAtAccept === true
      || item.completion?.currentDronePositionAtAccept === true;
    const liveWaypointPosition = waypointPositionCompletion ? currentPositionText(getPlayerPosition, 2) : null;
    const suggestion = {
      label: item.label,
      kind: kindMap[item.kind] || monacoApi.languages.CompletionItemKind.Function,
      insertText: dronePositionCompletion
        ? 'createDrone({\n\tposition: [0, 2, 5],\n\tchase: false,\n\tattack: false,\n\tcapture: false,\n\trange: 10\n})'
        : waypointPositionCompletion
        ? `${item.label}(${liveWaypointPosition?.slice(1, -1) ?? '0, 0, 0'})`
        : withCurrentPosition(built.insertText, playerPosition),
      insertTextRules: !waypointPositionCompletion && !dronePositionCompletion && built.isSnippet
        ? monacoApi.languages.CompletionItemInsertTextRule.InsertAsSnippet
        : undefined,
      detail: item.detail,
      documentation: item.doc ? { value: item.doc } : undefined,
      range,
      sortText: '0' + item.label,
      filterText: item.label,
    };
    const commandId = dronePositionCompletion ? getDronePositionCommandId?.()
      : waypointPositionCompletion ? getWaypointPositionCommandId?.() : null;
    if (commandId) suggestion.command = { id: commandId };
    return suggestion;
  }

  const completionRegistration = languages.registerCompletionItemProvider('javascript', {
    triggerCharacters: ['.', '{'],
    provideCompletionItems(model, position, _context, token) {
      const { getPlayerPosition, getDroneSpawnPosition, getWaypointPositionCommandId,
        getDronePositionCommandId } = state.options;
      const range = wordRangeFromMonaco(model, position);
      const lineContent = model.getLineContent(position.lineNumber);
      const source = model.getValueInRange({
        startLineNumber: 1, startColumn: 1,
        endLineNumber: position.lineNumber, endColumn: position.column,
      });
      const context = completionSourceContext(source);
      if (!context) {
        return { suggestions: [] };
      }
      const prefix = lineContent.slice(range.startColumn - 1, position.column - 1);
      const matches = name => name.startsWith(prefix);

      const playerPosition = currentPositionText(getPlayerPosition);
      const options = optionContext(source, API_DOCS, PLAYER_DOCS);
      if (options) {
        const buildOptionSuggestions = names => {
          if (!(names instanceof Set) || token?.isCancellationRequested) return { suggestions: [] };
          return { incomplete: true, suggestions: options
            .filter(option => names.has(option.name) && matches(option.name)).map(option => {
          let value = option.name === 'position' && playerPosition ? playerPosition : option.example;
          if (option.name === 'position' && playerPosition && option.playerYOffset) {
            const p = JSON.parse(playerPosition);
            p[1] += option.playerYOffset;
            value = '[' + p.map(n => n.toFixed(1)).join(', ') + ']';
          }
          const nameOnly = appSettings.get('codeCoach') === 'off'
            || /^\s*:/.test(lineContent.slice(range.endColumn - 1));
          return {
            label: option.name, kind: kindMap.Property, range,
            insertText: nameOnly ? option.name : option.name + ': ' + (value ?? '${1:value}'),
            insertTextRules: nameOnly || value != null ? undefined
              : monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            detail: option.type, documentation: option.description,
            sortText: '0' + option.name,
            filterText: option.name,
          };
          }) };
        };
        if (typeof state.resolveOptionNames !== 'function') return { suggestions: [] };
        const names = state.resolveOptionNames(model, position, token, range);
        return names && typeof names.then === 'function'
          ? names.then(buildOptionSuggestions)
          : buildOptionSuggestions(names);
      }
      const beforeWord = context.masked.slice(0, source.length - prefix.length);
      // Objects and arrays contain keys/values, not global API identifiers.
      const inValue = context.stack.some(({ ch, index }) => {
        if (ch === '[') return true;
        if (ch !== '{') return false;
        const beforeBrace = context.masked.slice(0, index);
        const isBlock = /(?:\)|=>|\belse|\btry|\bfinally)\s*$/.test(beforeBrace)
          || /\bclass(?:\s+[A-Za-z_$][\w$]*)?(?:\s+extends\s+[^{}]+)?\s*$/.test(beforeBrace)
          || /\bstatic\s*$/.test(beforeBrace);
        return !isBlock;
      });
      if (inValue) return { suggestions: [] };
      if (/\.\s*$/.test(beforeWord)) {
        if (typeof state.resolveMemberNames !== 'function') return { suggestions: [] };
        const buildMemberSuggestions = names => {
          if (!(names instanceof Set) || token?.isCancellationRequested) return { suggestions: [] };
          const unique = new Map();
          for (const item of [...MEMBER_DOCS, ...PLAYER_DOCS, ...CONSOLE_DOCS]) {
            if (!names.has(item.label) || !matches(item.label) || unique.has(item.label)) continue;
            unique.set(item.label, toSuggestion(item, range, monaco, lineContent, playerPosition));
          }
          return { incomplete: true, suggestions: [...unique.values()] };
        };
        const names = state.resolveMemberNames(model, position, token, range);
        return names && typeof names.then === 'function'
          ? names.then(buildMemberSuggestions)
          : buildMemberSuggestions(names);
      }

      // The next typed word may belong to an options object. Ask Monaco to
      // refresh this provider instead of only filtering cached global names.
      if (!prefix || !/(?:^|[;{}(=,!?:]|\breturn|\bawait|=>)\s*$/.test(beforeWord)) return { suggestions: [] };
      return { incomplete: true, suggestions: [...API_DOCS, ...KEYWORD_DOCS].flatMap(item => {
        const rank = globalNameMatchRank(item.label, prefix);
        if (rank < 0) return [];
        const suggestion = toSuggestion(item, range, monaco, lineContent, playerPosition);
        return [{ ...suggestion,
          sortText: '0' + rank + item.label,
          // Monaco also filters results; anchor discovered words to the typed query.
          filterText: rank === 0 ? item.label : prefix + ' ' + item.label,
        }];
      }) };
    },
  });

  const hoverRegistration = languages.registerHoverProvider('javascript', {
    provideHover(model, position, _token, context) {
      const word = model.getWordAtPosition(position);
      if (!word) return null;
      const entry = findHoverEntry(word.word);
      if (!entry) return null;
      return {
        range: new monaco.Range(
          position.lineNumber, word.startColumn,
          position.lineNumber, word.endColumn
        ),
        ...buildHover(entry, context),
      };
    },
  });
  state.disposables = [completionRegistration, hoverRegistration];
  return state;
}
