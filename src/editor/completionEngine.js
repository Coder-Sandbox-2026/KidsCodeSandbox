/**
 * Shared completion builder.
 *
 * Range and insert text are independent:
 *
 *   RANGE  — the current Monaco identifier only.
 *            Answers: "What existing text should be replaced?"
 *
 *   TEXT   — the Code Coach template for Off / Basic / Guided / High.
 *            Answers: "What should be inserted into that range?"
 *
 * Token completions may include the API's own arguments and callbacks.
 * They must not include surrounding source the student already typed
 * (for example "const player = " or "print(").
 */
import {
  inferCompletion,
  isExpressionContext,
  lineAlreadyHasCall,
  resolveCompletionInsert,
  shouldEndWithSemicolon,
} from './codeCoach.js';

export function wordRangeFromMonaco(model, position) {
  const word = model.getWordUntilPosition(position);
  return {
    startLineNumber: position.lineNumber,
    endLineNumber: position.lineNumber,
    startColumn: word.startColumn,
    endColumn: word.endColumn,
  };
}

/** Replace only the identifier columns. Used by tests; Monaco does this natively. */
export function replaceWord(line, startColumn, endColumn, insertText) {
  return line.slice(0, startColumn - 1) + insertText + line.slice(endColumn - 1);
}

export function isMemberAccess(line, wordStartColumn) {
  return line[wordStartColumn - 2] === '.';
}

export function textAfterWord(line, wordEndColumn) {
  return line.slice(wordEndColumn - 1);
}

/** Rank global names only: full prefix, word prefix, then substring. */
export function globalNameMatchRank(name, query) {
  const lower = name.toLowerCase();
  const needle = query.toLowerCase();
  if (lower.startsWith(needle)) return 0;
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').toLowerCase().split(/[_\s]+/);
  if (words.some(word => word.startsWith(needle))) return 1;
  if (lower.includes(needle) || words.join('').includes(needle)) return 2;
  return -1;
}

export function isInCommentOrString(line, column) {
  const before = line.slice(0, Math.max(0, column - 1));
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  for (let i = 0; i < before.length; i++) {
    const ch = before[i];
    const prev = before[i - 1];
    if (prev === '\\' && (inSingle || inDouble || inTemplate)) continue;
    if (ch === "'" && !inDouble && !inTemplate) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && !inTemplate) inDouble = !inDouble;
    else if (ch === '`' && !inSingle && !inDouble) inTemplate = !inTemplate;
    else if (!inSingle && !inDouble && !inTemplate && ch === '/' && before[i + 1] === '/') {
      return true;
    }
  }
  return inSingle || inDouble || inTemplate;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Keep the API's own syntax. Only strip accidental source wrappers
 * such as "const player = findPlayer()" or a leading "await ".
 *
 * Never reduce a rich scaffold that already starts at the API name.
 * "onKeyDown("KeyE", () => {})" stays fully intact.
 */
export function asTokenTemplate(label, text) {
  if (text == null) return label;
  const trimmed = String(text).replace(/^\s+/, '');
  const escaped = escapeRegExp(label);

  if (new RegExp(`^${escaped}\\b`).test(trimmed)) {
    return trimmed;
  }

  const awaitWrapped = trimmed.match(new RegExp(`^await\\s+(${escaped}\\b[\\s\\S]*)`));
  if (awaitWrapped) return awaitWrapped[1];

  const declared = trimmed.match(
    new RegExp(`^(?:const|let|var)\\s+\\w+\\s*=\\s*(${escaped}\\b[\\s\\S]*)`)
  );
  if (declared) return declared[1];

  const word = trimmed.match(new RegExp(`\\b${escaped}\\b`));
  if (word && word.index != null) return trimmed.slice(word.index);
  return trimmed;
}

export function isAssignmentTemplate(label, text) {
  return new RegExp(`^${label}\\s*=`).test(String(text).trimStart());
}

function alreadyHasEqualsAfter(line, wordEndColumn) {
  return /^\s*=/.test(textAfterWord(line, wordEndColumn));
}

function alreadyHasLeadingKeyword(before, keyword) {
  return new RegExp(`\\b${keyword}\\s*$`).test(before.trimEnd());
}

function isStatementStart(before) {
  const t = before.trimEnd();
  return t === '' || /[{};]$/.test(t);
}

/**
 * Build the word-only range plus Code Coach insert text.
 * Does not shrink Guided/High scaffolds down to name().
 */
export function buildCompletion(item, {
  level,
  line = '',
  wordStartColumn = 1,
  wordEndColumn = 1,
} = {}) {
  const label = item.label;
  const kind = item.completion?.kind || 'token';
  const alreadyHasCall = lineAlreadyHasCall(line, wordEndColumn);
  const range = {
    startColumn: wordStartColumn,
    endColumn: wordEndColumn,
  };

  if (kind === 'statement') {
    const resolved = resolveCompletionInsert(item, level, {
      alreadyHasCall,
      line,
      wordStartColumn,
      wordEndColumn,
    });
    return { ...resolved, range, kind };
  }

  const resolved = resolveCompletionInsert(item, level, {
    alreadyHasCall,
    line,
    wordStartColumn,
    wordEndColumn,
  });

  let insertText = asTokenTemplate(label, resolved.insertText);

  if (alreadyHasCall) {
    return { insertText: label, isSnippet: false, range, kind: 'token' };
  }

  if (isAssignmentTemplate(label, insertText)) {
    const member = isMemberAccess(line, wordStartColumn);
    if (!member || alreadyHasEqualsAfter(line, wordEndColumn)) {
      insertText = label;
    }
  }

  const completion = inferCompletion(item);
  const keyword = completion.leadingKeyword;
  if (keyword && !alreadyHasCall) {
    const before = line.slice(0, Math.max(0, wordStartColumn - 1));
    if (
      isStatementStart(before)
      && !alreadyHasLeadingKeyword(before, keyword)
      && !insertText.startsWith(`${keyword} `)
    ) {
      insertText = `${keyword} ${insertText}`;
    }
  }

  if (shouldEndWithSemicolon(line, wordStartColumn, wordEndColumn, insertText)) {
    insertText = insertText.replace(/\s*$/, '') + ';';
  }

  return {
    insertText,
    isSnippet: /\$\{\d/.test(insertText),
    range,
    kind: 'token',
  };
}

/** Simulate Monaco: replace the word range, leave everything else. */
export function completeLine(line, partialStart, item, level) {
  const wordEndColumn = partialStart + (line.slice(partialStart - 1).match(/^\w*/)?.[0].length || 0);
  const { insertText } = buildCompletion(item, {
    level,
    line,
    wordStartColumn: partialStart,
    wordEndColumn,
  });
  return replaceWord(line, partialStart, wordEndColumn, insertText);
}

/** Read only when generating insert text; documentation metadata stays static. */
export function currentPositionText(getPosition, precision = 1) {
  try {
    const p = getPosition?.();
    if (p && [p.x, p.y, p.z].every(Number.isFinite)) {
      const digits = Number.isInteger(precision) ? Math.max(0, Math.min(6, precision)) : 1;
      return '[' + [p.x, p.y, p.z].map(n => Number(n.toFixed(digits)).toFixed(digits)).join(', ') + ']';
    }
  } catch { /* The game may not be initialized yet. */ }
  return null;
}

export function withCurrentPosition(text, position) {
  return position ? text.replace(/(\bposition\s*:\s*)\[[^\]\n]*\]/g, (_, prefix) => prefix + position) : text;
}

/** Update an accepted addPoint completion using the Player's position at command time. */
export function replaceAcceptedWaypointPosition(editor, getPlayerPosition) {
  const coordinates = currentPositionText(getPlayerPosition, 2);
  const model = editor?.getModel?.();
  const cursor = editor?.getPosition?.();
  if (!coordinates || !model || !cursor) return false;
  const beforeCursor = model.getValueInRange({
    startLineNumber: cursor.lineNumber, startColumn: 1,
    endLineNumber: cursor.lineNumber, endColumn: cursor.column,
  });
  const match = /\baddPoint\([^()\n]*\)$/.exec(beforeCursor);
  if (!match) return false;
  editor.executeEdits('waypoint-current-position', [{
    range: { startLineNumber: cursor.lineNumber, startColumn: cursor.column - match[0].length,
      endLineNumber: cursor.lineNumber, endColumn: cursor.column },
    text: `addPoint(${coordinates.slice(1, -1)})`,
  }]);
  return true;
}

/** Replace the Drone scaffold with a fresh camera-forward position on acceptance. */
export function replaceAcceptedDronePosition(editor, getDroneSpawnPosition) {
  const coordinates = currentPositionText(getDroneSpawnPosition, 2);
  const model = editor?.getModel?.();
  const cursor = editor?.getPosition?.();
  if (!coordinates || !model || !cursor) return false;
  const beforeCursor = model.getValueInRange({
    startLineNumber: Math.max(1, cursor.lineNumber - 8), startColumn: 1,
    endLineNumber: cursor.lineNumber, endColumn: cursor.column,
  });
  const match = /createDrone\(\{[\s\S]*?position\s*:\s*\[[^\]]*\][\s\S]*?\}\)$/.exec(beforeCursor);
  if (!match) return false;
  const startOffset = beforeCursor.length - match[0].length;
  const prefix = beforeCursor.slice(0, startOffset);
  const startLine = Math.max(1, cursor.lineNumber - 8) + (prefix.match(/\n/g)?.length ?? 0);
  const startColumn = prefix.includes('\n') ? prefix.length - prefix.lastIndexOf('\n') : prefix.length + 1;
  const text = match[0].replace(/(position\s*:\s*)\[[^\]]*\]/, `$1${coordinates}`);
  editor.executeEdits('drone-camera-forward-position', [{
    range: { startLineNumber: startLine, startColumn, endLineNumber: cursor.lineNumber, endColumn: cursor.column },
    text,
  }]);
  return true;
}

/** Lightweight lexical context shared by custom completions. */
export function completionSourceContext(source) {
  let masked = '';
  for (let i = 0; i < source.length;) {
    const rest = source.slice(i);
    const token = rest.match(/^(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[^]*?\*\/|\/\/[^\n]*(?:\n|$))/);
    if (token) {
      if (token[0].startsWith('//') && !token[0].endsWith('\n')) return null;
      masked += token[0].replace(/[^\n]/g, ' ');
      i += token[0].length;
    } else {
      // Templates, regex literals and unfinished strings are intentionally skipped.
      if (/['"`/]/.test(source[i])) return null;
      masked += source[i++];
    }
  }
  const stack = [];
  for (let i = 0; i < masked.length; i++) {
    const ch = masked[i];
    if ('({['.includes(ch)) stack.push({ ch, index: i });
    else if (')}]'.includes(ch)) {
      if (stack.at(-1)?.ch !== ({ ')': '(', '}': '{', ']': '[' })[ch]) return null;
      stack.pop();
    }
  }
  return { masked, stack };
}

/** Conservative first-argument options context. Strings/comments retain offsets. */
export function optionContext(source, globals, playerMethods) {
  const context = completionSourceContext(source);
  if (!context) return null;
  const { masked, stack } = context;
  const object = stack.at(-1);
  if (object?.ch !== '{') return null;
  const before = masked.slice(0, object.index);
  const call = before.match(/(?:^|[^\w$.])(?:(player)\.)?([A-Za-z_$][\w$]*)\s*\(\s*$/);
  if (!call) return null;
  const entry = (call[1] ? playerMethods : globals).find(item => item.label === call[2]);
  if (!entry?.options?.length) return null;
  // Some APIs (print/setText) take their options after another argument.
  if (!/\(\s*(?:options|settings)\??\s*\)/.test(entry.doc.split('\n')[0])) return null;
  const body = masked.slice(object.index + 1);
  if (/[{}]/.test(body) || !/(?:^|,)\s*[\w$]*$/.test(body)) return null;
  const used = new Set([...body.matchAll(/(?:^|,)\s*([\w$]+)\s*:/g)].map(m => m[1]));
  return entry.options.filter(option => !used.has(option.name));
}
