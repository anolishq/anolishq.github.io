import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { linkOutside } from "./outside-links.mjs";

const repoRoot = await fs.mkdtemp(path.join(os.tmpdir(), "outside-links-"));
const docsRoot = path.join(repoRoot, "docs");
await fs.mkdir(path.join(repoRoot, "tools/kernel"), { recursive: true });
await fs.mkdir(path.join(docsRoot, "rfcs"), { recursive: true });
await fs.writeFile(path.join(repoRoot, "tools/kernel/README.md"), "");
await fs.writeFile(path.join(docsRoot, "index.md"), "");

const link = (markdown) =>
  linkOutside(markdown, {
    file: path.join(docsRoot, "rfcs/kernel.md"),
    docsRoot,
    repoRoot,
    repo: "anolishq/anolis",
    ref: "v0.20.0",
  });
const GITHUB = "https://github.com/anolishq/anolis/blob/v0.20.0";

test("a link that leaves docs/ points at the file on GitHub", () => {
  assert.equal(link("see [k](../../tools/kernel/README.md)."), `see [k](${GITHUB}/tools/kernel/README.md).`);
  assert.equal(link("[k](../../tools/kernel)"), `[k](${GITHUB}/tools/kernel)`);
});

test("its anchor is kept, and code in the link text does not hide it", () => {
  assert.equal(
    link("[`tools/kernel/`](../../tools/kernel/README.md#run)"),
    `[\`tools/kernel/\`](${GITHUB}/tools/kernel/README.md#run)`,
  );
});

test("a reference-style definition is rewritten", () => {
  assert.equal(link("[k]: ../../tools/kernel/README.md"), `[k]: ${GITHUB}/tools/kernel/README.md`);
});

test("links inside docs/, URLs, anchors and site paths are left alone", () => {
  for (const same of ["[i](../index.md)", "[e](https://example.org/a)", "[a](#top)", "[s](/repos/)", "[m](mailto:a@b.c)"]) {
    assert.equal(link(same), same);
  }
});

test("a link to a file the repo does not have is left for the build to refuse", () => {
  const dead = "[k](../../tools/gone/README.md)";
  assert.equal(link(dead), dead);
});

test("an image is left alone: a GitHub page is not an image", () => {
  const image = "![k](../../tools/kernel/README.md)";
  assert.equal(link(image), image);
});
