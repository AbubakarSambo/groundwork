/**
 * THE MARKER A CHECK-IN WRITES WHEN IT CLOSES, in a file that imports nothing. It lived in prompt-library.ts, which imports half the product, so
 * a prompt built from it while that library was still loading (a-typed-finish-is-a-finish.ts, through an import cycle) read "write undefined at
 * the very end", and the model was never told the marker. Everything reads it from here; prompt-library re-exports it for older imports.
 */
export const SESSION_CLOSE_MARKER = '[[SESSION_COMPLETE]]';
