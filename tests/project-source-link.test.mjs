import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("../components/ProjectSourceLink.tsx", import.meta.url), "utf8");
const component = { exports: {} };
new Function("require", "module", "exports", ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 },
}).outputText)(require, component, component.exports);
const render = (source) => renderToStaticMarkup(React.createElement(component.exports.default, { source, title: "Example" }));

test("a private repository is named but never offered as a link", () => {
  const html = render({ url: "https://github.com/someone/hidden", label: "Backend (private)", visibility: "private" });
  assert.doesNotMatch(html, /<a\b|href=|someone\/hidden/);
  assert.match(html, /Backend/);
  assert.match(html, /Private repository/);
});

test("a public repository still opens", () => {
  const html = render({ url: "https://github.com/someone/open", label: "Source code", visibility: "public" });
  assert.match(html, /href="https:\/\/github\.com\/someone\/open"/);
  assert.doesNotMatch(html, /Private repository/);
});
