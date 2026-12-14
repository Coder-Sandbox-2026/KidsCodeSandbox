import { parse as parseJavaScript } from 'acorn';

const COMPLETION_MEMBER = '__kids_code_completion_receiver_61bd__';
const ANALYSIS_CACHE = new WeakMap();

function isScopeNode(type) {
  return type === 'Program' || type === 'BlockStatement' || type === 'SwitchStatement'
    || type === 'ForStatement' || type === 'ForInStatement' || type === 'ForOfStatement'
    || type === 'CatchClause' || type === 'FunctionDeclaration'
    || type === 'FunctionExpression' || type === 'ArrowFunctionExpression';
}

function isFunctionScope(scope) {
  return scope?.functionScope === true || scope?.type === 'Program';
}

function nearestFunctionScope(scope) {
  for (let current = scope; current; current = current.parent) {
    if (isFunctionScope(current)) return current;
  }
  return scope;
}

function isAncestor(ancestor, scope) {
  for (let current = scope; current; current = current.parent) {
    if (current === ancestor) return true;
  }
  return false;
}

function findBinding(scope, name) {
  for (let current = scope; current; current = current.parent) {
    if (current.bindings.has(name)) return current.bindings.get(name);
  }
  return null;
}

function addBinding(scope, name) {
  if (!scope || !name) return null;
  if (!scope.bindings.has(name)) scope.bindings.set(name, { name, scope, writes: [] });
  return scope.bindings.get(name);
}

function memberRangeOffsets(model, position, range) {
  if (!model?.getOffsetAt || !range || !position) return null;
  const start = model.getOffsetAt({ lineNumber: position.lineNumber, column: range.startColumn });
  const end = model.getOffsetAt({ lineNumber: position.lineNumber, column: range.endColumn });
  const source = model.getValue();
  let dot = start - 1;
  while (dot >= 0 && /\s/.test(source[dot])) dot--;
  if (source[dot] !== '.') return null;
  return { source, start, end, dot };
}

function hasRepeatedSimpleAssignment(source, dot) {
  const beforeDot = source.slice(0, dot);
  const receiver = beforeDot.match(/([A-Za-z_$][\w$]*)\s*$/)?.[1];
  if (!receiver) return false;
  const escaped = receiver.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // A cheap candidate check skips full AST work for the common single-
  // initializer case. The AST pass below still validates actual scope/writes.
  const assignments = beforeDot.match(new RegExp(`(?<![\\w$.])${escaped}\\s*=(?!=|>)`, 'g'));
  return (assignments?.length ?? 0) > 1;
}

function parseCompletionSource(model, source, dot, end) {
  const analysisSource = source.slice(0, dot) + `.${COMPLETION_MEMBER}` + source.slice(end);
  let cached = ANALYSIS_CACHE.get(model);
  if (cached?.source === analysisSource) return cached.ast;
  try {
    const ast = parseJavaScript(analysisSource, {
      ecmaVersion: 'latest', sourceType: 'script',
      allowAwaitOutsideFunction: true, allowReturnOutsideFunction: true,
    });
    cached = { source: analysisSource, ast };
  } catch {
    cached = { source: analysisSource, ast: null };
  }
  ANALYSIS_CACHE.set(model, cached);
  return cached.ast;
}

/**
 * Locate the last straight-line assignment to a simple local receiver. Monaco's
 * JS service otherwise keeps the initializer type when JS assigns a different
 * API result later (for example, Drone -> WaypointSystem).
 */
export function latestReceiverAssignment(model, position, range) {
  const offsets = memberRangeOffsets(model, position, range);
  if (!offsets) return null;
  const { source, start, end, dot } = offsets;
  if (!hasRepeatedSimpleAssignment(source, dot)) return null;
  const ast = parseCompletionSource(model, source, dot, end);
  if (!ast) return null;

  const rootScope = { type: 'Program', functionScope: true, parent: null, bindings: new Map() };
  const scopeForNode = new WeakMap();
  const writes = [];
  let receiver = null;
  let receiverScope = null;

  function visit(node, parent, grandparent, parentScope) {
    if (!node || typeof node.type !== 'string') return;
    let scope = parentScope;
    if (node !== ast && isScopeNode(node.type)) {
      scope = {
        type: node.type,
        functionScope: node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression'
          || node.type === 'ArrowFunctionExpression',
        parent: parentScope,
        bindings: new Map(),
      };
    }
    scopeForNode.set(node, scope);

    if ((node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') && node.id) {
      addBinding(parentScope, node.id.name);
    }
    if (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression'
      || node.type === 'ArrowFunctionExpression') {
      for (const param of node.params) if (param.type === 'Identifier') addBinding(scope, param.name);
    }
    if (node.type === 'CatchClause' && node.param?.type === 'Identifier') {
      addBinding(scope, node.param.name);
    }
    if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier') {
      const declaration = parent;
      const bindingScope = declaration?.kind === 'var' ? nearestFunctionScope(scope) : scope;
      const binding = addBinding(bindingScope, node.id.name);
      if (node.init) writes.push({ name: node.id.name, binding, right: node.init,
        scope, position: node.start, kind: 'declaration' });
    }
    if (node.type === 'AssignmentExpression' && node.operator === '='
      && node.left.type === 'Identifier') {
      const standalone = parent?.type === 'ExpressionStatement' && parent.expression === node;
      const unconditionalStatement = standalone
        && (grandparent?.type === 'Program' || grandparent?.type === 'BlockStatement');
      writes.push({ name: node.left.name, right: node.right, scope,
        position: node.start, kind: 'assignment', unconditionalStatement });
    }

    if (node.type === 'MemberExpression' && !node.computed
      && node.property?.type === 'Identifier' && node.property.name === COMPLETION_MEMBER) {
      receiver = node.object;
      receiverScope = scope;
    }

    for (const value of Object.values(node)) {
      if (Array.isArray(value)) {
        for (const child of value) if (child && typeof child.type === 'string') {
          visit(child, node, parent, scope);
        }
      } else if (value && typeof value.type === 'string') {
        visit(value, node, parent, scope);
      }
    }
  }

  visit(ast, null, null, rootScope);
  if (receiver?.type !== 'Identifier' || !receiverScope) return null;
  const binding = findBinding(receiverScope, receiver.name);
  if (!binding) return null;
  const currentFunction = nearestFunctionScope(receiverScope);
  const applicableWrites = writes.filter(write => write.name === receiver.name
    && write.position < receiver.start
    && (isAncestor(write.scope, receiverScope)
      || nearestFunctionScope(write.scope) === currentFunction)
    && (write.binding === binding || findBinding(write.scope, receiver.name) === binding));
  applicableWrites.sort((left, right) => left.position - right.position);
  const lastDefiniteWrite = applicableWrites.filter(write => write.kind === 'declaration'
    || (write.unconditionalStatement && isAncestor(write.scope, receiverScope))).at(-1);
  const possibleLaterWrites = applicableWrites.filter(write => write.kind === 'assignment'
    && (!lastDefiniteWrite || write.position > lastDefiniteWrite.position));
  if (!possibleLaterWrites.length && lastDefiniteWrite?.kind !== 'assignment') return null;

  const inferenceWrites = lastDefiniteWrite
    ? [lastDefiniteWrite, ...possibleLaterWrites]
    : possibleLaterWrites;
  const expressions = [...new Set(inferenceWrites.map(write =>
    source.slice(write.right.start, write.right.end)))];
  if (!expressions.length) return null;
  const rightText = expressions.length === 1 ? expressions[0]
    : expressions.slice(1).reduce((tail, expression) =>
      `Math.random() < 0.5 ? (${tail}) : (${expression})`, `(${expressions[0]})`);

  return {
    receiverStart: receiver.start,
    memberEnd: end,
    rightText,
  };
}
