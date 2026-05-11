/**
 * Polyfills for older Node (e.g. 18.16) used by Metro 0.83+:
 * - Array.prototype.toReversed (Node 20+)
 * - URL.canParse (Node 18.17+ / 20+)
 *
 * Load with: node --require ./scripts/node-polyfills.cjs ...
 */
if (typeof URL !== "undefined" && typeof URL.canParse !== "function") {
  URL.canParse = function canParse(input, base) {
    try {
      new URL(input, base);
      return true;
    } catch {
      return false;
    }
  };
}
if (typeof Array.prototype.toReversed !== "function") {
  Object.defineProperty(Array.prototype, "toReversed", {
    value: function toReversed() {
      return [...this].reverse();
    },
    configurable: true,
    writable: true,
  });
}
