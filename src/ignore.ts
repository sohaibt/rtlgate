import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const KNOWN_RULES = [
  "css-physical-property",
  "css-physical-value",
  "tw-directional-utility",
  "html-root-dir-lang",
  "input-ltr-dir",
  "locale-bidi-unisolated",
  "runtime-overflow",
  "runtime-clipped-text",
] as const;

function normalizePattern(pattern: string): string {
  return pattern.trim().replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
}

export function loadIgnoreFile(cwd = process.cwd()): string[] {
  const file = join(cwd, ".rtlgateignore");
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map(normalizePattern)
    .filter(Boolean);
}

function escapeRegex(text: string): string {
  return text.replace(/[.+^${}()|[\]\\]/g, "\\$&");
}

function globToRegExp(glob: string): RegExp {
  let out = "^";
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === "*" && glob[i + 1] === "*") {
      i += 1;
      if (glob[i + 1] === "/") {
        out += "(?:.*/)?";
        i += 1;
      } else {
        out += ".*";
      }
    } else if (ch === "*") out += "[^/]*";
    else if (ch === "?") out += "[^/]";
    else out += escapeRegex(ch);
  }
  return new RegExp(out + "$");
}

function matchesPattern(relPath: string, rawPattern: string): boolean {
  const pattern = normalizePattern(rawPattern);
  if (!pattern) return false;
  const posix = relPath.replace(/\\/g, "/");
  const re = globToRegExp(pattern);
  if (!pattern.includes("/")) {
    if (re.test(posix)) return true;
    return posix.split("/").some((segment) => re.test(segment));
  }
  if (re.test(posix)) return true;
  return posix.startsWith(`${pattern}/`) && !pattern.includes("*") && !pattern.includes("?");
}

export function isIgnored(relPath: string, patterns: string[]): boolean {
  const posix = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
  return patterns.some((raw) => {
    const pattern = normalizePattern(raw);
    return Boolean(pattern) && (matchesPattern(posix, pattern) || posix === pattern || posix.startsWith(`${pattern}/`));
  });
}

export function parseDisableRules(values: string[] | undefined): string[] {
  const rules = (values ?? []).flatMap((value) => value.split(",")).map((value) => value.trim()).filter(Boolean);
  for (const rule of rules) {
    if (!KNOWN_RULES.includes(rule as (typeof KNOWN_RULES)[number])) {
      throw new Error(`unknown --disable-rule ${rule}`);
    }
  }
  return rules;
}
