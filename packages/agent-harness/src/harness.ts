import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import matter from "gray-matter";

type Marketplace = {
  plugins?: Array<{
    name?: string;
    source?: string;
    version?: string;
  }>;
};

type PluginManifest = {
  name?: string;
  version?: string;
};

type ThirdpartyManifest = {
  version?: number;
  sources?: ThirdpartySource[];
};

type ThirdpartySource = {
  id?: string;
  type?: string;
  url?: string;
  ref?: string;
  skills?: ThirdpartySkill[];
};

type ThirdpartySkill = {
  name?: string;
  path?: string;
  ref?: string;
  overrides?: { explicitOnly?: boolean };
};

type ThirdpartyLock = {
  version?: number;
  skills?: Record<string, ThirdpartyLockEntry>;
};

type ThirdpartyLockEntry = {
  manifestSourceId?: string;
  sourceType?: string;
  sourceUrl?: string;
  ref?: string;
  resolvedCommit?: string;
  upstreamPath?: string;
  contentHash?: string;
  skillsCliVersion?: string | null;
};

export type HarnessOptions = {
  /**
   * Maps each installed skill's repo-relative source directory to the target
   * roots it is linked into. When given, links between skills must point at a
   * skill installed in every root the linking skill is installed in.
   */
  skillTargetRoots?: (root: string) => Map<string, Set<string>>;
};

const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const markdownLinkPattern = /\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const urlSchemePattern = /^[a-z][a-z0-9+.-]*:/i;
let failed = false;

function usage(exitCode = 2): never {
  console.error(
    [
      "Usage: agent-config check harness [options]",
      "",
      "Options:",
      "  --root <path>  Repository root (default: current directory)",
      "  --help, -h     Show help",
    ].join("\n"),
  );
  process.exit(exitCode);
}

function parseArgs(args: string[]): { root: string } {
  let root = process.cwd();

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--root") {
      const value = args[i + 1];
      if (!value || value.startsWith("-")) {
        usage();
      }
      root = value;
      i += 1;
    } else if (arg === "--help" || arg === "-h") {
      usage(0);
    } else {
      console.error(`Unknown option: ${arg}`);
      usage();
    }
  }

  return { root: resolve(root) };
}

function reportError(message: string): void {
  console.error(`ERROR: ${message}`);
  failed = true;
}

function readJson<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    reportError(`${path}: invalid JSON (${message})`);
    return null;
  }
}

function subdirs(path: string): string[] {
  if (!existsSync(path)) {
    return [];
  }

  return readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(path, entry.name));
}

function skillFiles(): string[] {
  const rootSkills = subdirs("skills")
    .map((skillDir) => join(skillDir, "SKILL.md"))
    .filter(existsSync);

  const thirdpartySkills = subdirs("thirdparty/skills")
    .map((skillDir) => join(skillDir, "SKILL.md"))
    .filter(existsSync);

  const pluginSkills = subdirs("plugins").flatMap((pluginDir) =>
    subdirs(join(pluginDir, "skills")).flatMap((skillsDir) =>
      subdirs(skillsDir)
        .map((skillDir) => join(skillDir, "SKILL.md"))
        .filter(existsSync),
    ),
  );

  return [...rootSkills, ...thirdpartySkills, ...pluginSkills].sort();
}

function frontmatterName(path: string): string | null {
  try {
    const { data } = matter(readFileSync(path, "utf8"));
    const name = data.name;
    return typeof name === "string" ? name : null;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    reportError(`${path}: invalid frontmatter (${message})`);
    return null;
  }
}

function checkSkillNames(): void {
  for (const skillFile of skillFiles()) {
    const expected = basename(dirname(skillFile));
    const name = frontmatterName(skillFile);

    if (!name) {
      reportError(`${skillFile}: missing frontmatter name`);
      continue;
    }

    if (!slugPattern.test(name)) {
      reportError(`${skillFile}: name '${name}' is not a slug`);
    }

    if (name !== expected) {
      reportError(`${skillFile}: name '${name}' should match '${expected}'`);
    }
  }
}

function checkPluginManifestsAndMarketplace(): void {
  const marketplacePath = ".claude-plugin/marketplace.json";

  if (!existsSync(marketplacePath)) {
    reportError(`${marketplacePath}: missing marketplace manifest`);
    return;
  }

  const marketplace = readJson<Marketplace>(marketplacePath);
  if (!marketplace) {
    return;
  }

  const marketplacePlugins = marketplace.plugins ?? [];
  const localPlugins = new Map<string, string>();

  for (const pluginDir of subdirs("plugins")) {
    const manifestPath = join(pluginDir, ".claude-plugin", "plugin.json");
    if (!existsSync(manifestPath)) {
      continue;
    }

    const manifest = readJson<PluginManifest>(manifestPath);
    if (!manifest) {
      continue;
    }

    const expectedName = basename(pluginDir);
    const name = manifest.name ?? "";
    const version = manifest.version ?? "";

    if (name !== expectedName) {
      reportError(
        `${manifestPath}: name '${name}' should match '${expectedName}'`,
      );
    }

    if (!slugPattern.test(name)) {
      reportError(`${manifestPath}: name '${name}' is not a slug`);
    }

    if (!version) {
      reportError(`${manifestPath}: missing version`);
      continue;
    }

    if (localPlugins.has(name)) {
      reportError(`${manifestPath}: duplicate local plugin name '${name}'`);
      continue;
    }
    localPlugins.set(name, version);
  }

  const publishedNames = new Set<string>();
  for (const marketPlugin of marketplacePlugins) {
    const name = marketPlugin.name ?? "";
    if (!slugPattern.test(name)) {
      reportError(`${marketplacePath}: plugin name '${name}' is not a slug`);
      continue;
    }

    if (publishedNames.has(name)) {
      reportError(`${marketplacePath}: duplicate entry for plugin '${name}'`);
      continue;
    }
    publishedNames.add(name);

    const localVersion = localPlugins.get(name);
    if (!localVersion) {
      reportError(`${marketplacePath}: plugin '${name}' has no local manifest`);
      continue;
    }

    if (marketPlugin.version !== localVersion) {
      const marketplaceVersion = marketPlugin.version;
      reportError(
        [
          `${name}: plugin version ${localVersion}`,
          `!= marketplace ${marketplaceVersion}`,
        ].join(" "),
      );
    }

    const expectedSource = `./plugins/${name}`;
    if (marketPlugin.source !== expectedSource) {
      reportError(
        `${name}: marketplace source '${marketPlugin.source}' is unexpected`,
      );
    }
  }
}

function assertSlug(name: string | undefined, path: string): name is string {
  if (!name) {
    reportError(`${path}: missing name`);
    return false;
  }

  if (!slugPattern.test(name)) {
    reportError(`${path}: name '${name}' is not a slug`);
    return false;
  }

  return true;
}

function isSafeRelativePath(path: string): boolean {
  const windowsAbsolute = /^[a-zA-Z]:/.test(path) || path.startsWith("\\\\");
  return (
    !path.startsWith("/") &&
    !windowsAbsolute &&
    !path.split(/[\\/]/).includes("..")
  );
}

function collectFiles(baseDir: string, currentDir = baseDir): string[] {
  return readdirSync(currentDir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === ".git" || entry.name === "node_modules") {
      return [];
    }

    const fullPath = join(currentDir, entry.name);
    if (entry.isDirectory()) {
      return collectFiles(baseDir, fullPath);
    }

    if (!entry.isFile()) {
      return [];
    }

    return [fullPath];
  });
}

function contentHash(dir: string): string {
  const hash = createHash("sha256");
  const files = collectFiles(dir).sort((a, b) => a.localeCompare(b));

  for (const file of files) {
    const relativePath = relative(dir, file).split(sep).join("/");
    const content = readFileSync(file);
    hash.update("path\0");
    hash.update(`${Buffer.byteLength(relativePath, "utf8")}\0`);
    hash.update(relativePath);
    hash.update("\0content\0");
    hash.update(`${content.length}\0`);
    hash.update(content);
    hash.update("\0");
  }

  return `sha256:${hash.digest("hex")}`;
}

function checkExplicitOnly(skillDir: string): void {
  const skillFile = join(skillDir, "SKILL.md");
  let data: Record<string, unknown>;
  try {
    data = matter(readFileSync(skillFile, "utf8"), {}).data;
  } catch {
    // frontmatterName already reports invalid frontmatter.
    return;
  }
  if (data["disable-model-invocation"] !== true) {
    reportError(
      `${skillFile}: explicitOnly override needs disable-model-invocation: true`,
    );
  }

  const openaiFile = join(skillDir, "agents", "openai.yaml");
  let policy: unknown;
  try {
    const yaml = existsSync(openaiFile) ? readFileSync(openaiFile, "utf8") : "";
    policy = matter(`---\n${yaml}\n---\n`, {}).data.policy;
  } catch (error) {
    const message =
      error instanceof Error ? error.message.split("\n")[0] : String(error);
    reportError(`${openaiFile}: invalid YAML (${message})`);
    return;
  }
  const allowed =
    typeof policy === "object" && policy !== null
      ? (policy as Record<string, unknown>).allow_implicit_invocation
      : undefined;
  if (allowed !== false) {
    reportError(
      `${openaiFile}: explicitOnly override needs policy.allow_implicit_invocation: false`,
    );
  }
}

function checkThirdpartySkills(): void {
  const manifestPath = "thirdparty/skills.manifest.json";
  const lockPath = "thirdparty/skills.lock.json";
  const skillsDir = "thirdparty/skills";

  if (
    !existsSync(manifestPath) &&
    !existsSync(skillsDir) &&
    !existsSync(lockPath)
  ) {
    return;
  }

  if (!existsSync(manifestPath)) {
    reportError(`${manifestPath}: missing third-party skill manifest`);
    return;
  }

  if (!existsSync(lockPath)) {
    reportError(`${lockPath}: missing third-party skill lock`);
    return;
  }

  const manifest = readJson<ThirdpartyManifest>(manifestPath);
  const lock = readJson<ThirdpartyLock>(lockPath);
  if (!manifest || !lock) {
    return;
  }

  if (manifest.version !== 1) {
    reportError(`${manifestPath}: unsupported version`);
  }

  if (lock.version !== 1) {
    reportError(`${lockPath}: unsupported version`);
  }

  const lockSkills = lock.skills ?? {};
  const expectedSkills = new Set<string>();
  const sourceIds = new Set<string>();

  for (const source of manifest.sources ?? []) {
    const sourceId = source.id;
    if (!assertSlug(sourceId, manifestPath)) {
      continue;
    }

    if (sourceIds.has(sourceId)) {
      reportError(`${manifestPath}: duplicate source id '${sourceId}'`);
    }
    sourceIds.add(sourceId);

    if (source.type !== "git") {
      reportError(`${manifestPath}: source '${sourceId}' must be type git`);
    }

    if (
      typeof source.url !== "string" ||
      source.url === "" ||
      typeof source.ref !== "string" ||
      source.ref === ""
    ) {
      reportError(`${manifestPath}: source '${sourceId}' missing url or ref`);
    }

    for (const skill of source.skills ?? []) {
      const name = skill.name;
      if (!assertSlug(name, manifestPath)) {
        continue;
      }

      if (
        typeof skill.path !== "string" ||
        !skill.path ||
        !isSafeRelativePath(skill.path)
      ) {
        reportError(`${manifestPath}: '${name}' has unsafe path`);
        continue;
      }

      if (
        skill.ref !== undefined &&
        (typeof skill.ref !== "string" || skill.ref.trim() === "")
      ) {
        reportError(`${manifestPath}: '${name}' has empty ref`);
      }

      if (expectedSkills.has(name)) {
        reportError(`${manifestPath}: duplicate skill '${name}'`);
      }
      expectedSkills.add(name);

      const skillDir = join("thirdparty", "skills", name);
      const skillFile = join(skillDir, "SKILL.md");
      if (!existsSync(skillFile)) {
        reportError(`${skillFile}: vendored skill missing`);
        continue;
      }

      const frontmatter = frontmatterName(skillFile);
      if (frontmatter !== name) {
        reportError(
          `${skillFile}: name '${frontmatter}' should match '${name}'`,
        );
      }

      if (skill.overrides?.explicitOnly) {
        checkExplicitOnly(skillDir);
      }

      const lockEntry = lockSkills[name];
      if (!lockEntry) {
        reportError(`${lockPath}: missing lock entry for '${name}'`);
        continue;
      }

      if (lockEntry.manifestSourceId !== sourceId) {
        reportError(`${lockPath}: '${name}' has wrong source id`);
      }

      if (lockEntry.sourceType !== source.type) {
        reportError(`${lockPath}: '${name}' has wrong source type`);
      }

      const expectedRef = skill.ref ?? source.ref;
      if (lockEntry.sourceUrl !== source.url || lockEntry.ref !== expectedRef) {
        reportError(`${lockPath}: '${name}' source does not match manifest`);
      }

      if (lockEntry.upstreamPath !== skill.path) {
        reportError(`${lockPath}: '${name}' path does not match manifest`);
      }

      if (!lockEntry.resolvedCommit) {
        reportError(`${lockPath}: '${name}' missing resolved commit`);
      }

      const actualHash = contentHash(skillDir);
      if (lockEntry.contentHash !== actualHash) {
        reportError(`${lockPath}: '${name}' content hash is stale`);
      }
    }
  }

  for (const name of Object.keys(lockSkills)) {
    if (!expectedSkills.has(name)) {
      reportError(`${lockPath}: unexpected lock entry '${name}'`);
    }
  }

  for (const skillDir of subdirs("thirdparty/skills")) {
    const name = basename(skillDir);
    if (!expectedSkills.has(name)) {
      reportError(`${skillDir}: vendored skill is not in manifest`);
    }

    try {
      if (!statSync(join(skillDir, "SKILL.md")).isFile()) {
        reportError(`${skillDir}: missing SKILL.md`);
      }
    } catch {
      reportError(`${skillDir}: missing SKILL.md`);
    }
  }
}

function blankOut(text: string): string {
  return text.replace(/[^\n]/g, " ");
}

// Blank code so link-like examples inside it are ignored while line numbers
// stay accurate.
function proseOnly(markdown: string): string {
  return markdown
    .replace(/^```[\s\S]*?^```/gm, blankOut)
    .replace(/`[^`\n]*`/g, blankOut);
}

function lineAt(text: string, index: number): number {
  return text.slice(0, index).split("\n").length;
}

function skillDirOf(path: string): string | null {
  const [root, name] = path.split("/");
  return root === "skills" && name ? `skills/${name}` : null;
}

function formatRoots(roots: Iterable<string>): string {
  return [...roots].sort().join(", ");
}

function checkSkillLinks(targetRoots?: Map<string, Set<string>>): void {
  for (const skillFile of skillFiles()) {
    const skillDir = dirname(skillFile);
    if (skillDirOf(skillDir) !== skillDir) {
      continue;
    }

    const markdownFiles = collectFiles(skillDir)
      .filter((file) => file.endsWith(".md"))
      .sort();
    for (const file of markdownFiles) {
      const text = proseOnly(readFileSync(file, "utf8"));
      for (const match of text.matchAll(markdownLinkPattern)) {
        const href = match[1];
        if (urlSchemePattern.test(href) || href.startsWith("#")) {
          continue;
        }

        const location = `${file}:${lineAt(text, match.index ?? 0)}`;
        const linkPath = decodeURI(href.split("#")[0]);
        if (linkPath.startsWith("/")) {
          reportError(`${location}: absolute link '${href}'`);
          continue;
        }

        const target = relative(".", join(dirname(file), linkPath))
          .split(sep)
          .join("/");
        const targetSkill = skillDirOf(target);
        if (!targetSkill) {
          reportError(`${location}: link '${href}' leaves skills/`);
          continue;
        }

        if (!existsSync(target)) {
          reportError(`${location}: broken link '${href}'`);
          continue;
        }

        if (!targetRoots || targetSkill === skillDir) {
          continue;
        }

        const linkerRoots = targetRoots.get(skillDir) ?? new Set<string>();
        const installedRoots =
          targetRoots.get(targetSkill) ?? new Set<string>();
        const missing = [...linkerRoots].filter(
          (targetRoot) => !installedRoots.has(targetRoot),
        );
        if (missing.length > 0) {
          reportError(
            `${location}: links to ${targetSkill}, which is not installed in ${formatRoots(missing)}`,
          );
        }
      }
    }
  }
}

export function checkAgentHarness(
  args: string[] = [],
  options: HarnessOptions = {},
): number {
  const { root } = parseArgs(args);
  const previousCwd = process.cwd();
  failed = false;

  try {
    process.chdir(root);
    checkSkillNames();
    checkPluginManifestsAndMarketplace();
    checkThirdpartySkills();
    checkSkillLinks(options.skillTargetRoots?.(root));
  } finally {
    process.chdir(previousCwd);
  }

  if (failed) {
    return 1;
  }

  console.log("Agent harness checks passed.");
  return 0;
}
