import { existsSync } from "fs";
import path from "path";

// `[text](target)`, but not an image's.
const LINK = /((?<!!)\[(?:[^\[\]]|\[[^\]]*\])*\]\()([^)\s]+)/g;

// Only <docsPath> is copied, so a relative link that leaves it would be dead
// here. Point it at the same file on GitHub, at the ref the docs came from.
// A link to a file the repo does not have is left alone, so the build fails.
export function linkOutside(markdown, { file, docsRoot, repoRoot, repo, ref }) {
  return markdown.replace(LINK, (whole, before, target) => {
    if (/^([a-z][a-z0-9+.-]*:|[/#])/i.test(target)) return whole;
    const [, rel, suffix] = target.match(/^([^?#]*)(.*)$/);
    const full = path.resolve(path.dirname(file), rel);
    const inside = (root) => full === root || full.startsWith(root + path.sep);
    if (inside(docsRoot) || !inside(repoRoot) || !existsSync(full)) return whole;
    const inRepo = path.relative(repoRoot, full).split(path.sep).join("/");
    return `${before}https://github.com/${repo}/blob/${ref}/${inRepo}${suffix}`;
  });
}
