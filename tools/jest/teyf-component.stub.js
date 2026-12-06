// Jest stub for Teyf component modules. `@teyf/angular` adapters import their
// Lit component only to register the custom element; unit tests under jsdom
// exercise Angular templates and bindings, not the web components themselves.
module.exports = {};
