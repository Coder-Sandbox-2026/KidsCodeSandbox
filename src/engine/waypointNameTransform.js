import { parse } from 'acorn';

/**
 * Annotate direct assignments from createWaypoint() without changing source
 * line count or the value returned by the call. Parsing failures leave code
 * untouched so normal execution reports the original syntax error.
 */
export function annotateWaypointNames(source, helperName) {
  let ast;
  try {
    ast = parse(source, {
      ecmaVersion: 'latest',
      sourceType: 'script',
      allowAwaitOutsideFunction: true,
      allowReturnOutsideFunction: true,
    });
  } catch {
    return source;
  }

  const edits = [];
  const visit = (node, parent = null) => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'CallExpression' && node.callee?.type === 'Identifier'
      && node.callee.name === 'createWaypoint') {
      let variableName = null;
      if (parent?.type === 'VariableDeclarator' && parent.init === node
        && parent.id.type === 'Identifier') variableName = parent.id.name;
      if (parent?.type === 'AssignmentExpression' && parent.operator === '=' && parent.right === node
        && parent.left.type === 'Identifier') variableName = parent.left.name;
      if (variableName) {
        edits.push({ start: node.start, end: node.end,
          before: `${helperName}((`, after: `), ${JSON.stringify(variableName)})` });
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'start' || key === 'end' || key === 'loc') continue;
      if (Array.isArray(value)) value.forEach(child => visit(child, node));
      else if (value && typeof value === 'object' && typeof value.type === 'string') visit(value, node);
    }
  };
  visit(ast);

  edits.sort((a, b) => b.start - a.start);
  let output = source;
  for (const edit of edits) {
    output = `${output.slice(0, edit.start)}${edit.before}${output.slice(edit.start, edit.end)}${edit.after}${output.slice(edit.end)}`;
  }
  return output;
}
