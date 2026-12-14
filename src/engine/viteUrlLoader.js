export async function resolve(specifier, context, nextResolve) {
  if (specifier.endsWith('?url')) {
    const href = new URL(specifier, context.parentURL).href;
    return {
      url: `data:text/javascript,${encodeURIComponent(`export default ${JSON.stringify(href)}`)}`,
      shortCircuit: true,
    };
  }
  return nextResolve(specifier, context);
}
