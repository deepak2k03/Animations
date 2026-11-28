import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildAnimation, discoverAnimations } from './build.mjs';
import { ALLOWED_CATEGORIES } from './scaffold.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(__dirname, '..');

const REQUIRED_SKILLS = [
  'animation-engineering',
  'visual-design',
  'motion-design',
  'educational-visualization',
  'algorithm-accuracy',
  'interaction-design',
  'accessibility',
  'performance',
  'quality-assurance'
];

const REQUIRED_ROOT_FILES = [
  'AGENTS.md',
  'RULES.md',
  'README.md',
  'package.json',
  '.agents/skills.json'
];

function walkFiles(dir, extFilter) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, extFilter));
    } else if (!extFilter || extFilter(full)) {
      results.push(full);
    }
  }
  return results;
}

function parseFrontmatter(content) {
  const m = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const lines = m[1].split(/\r?\n/);
  const fields = {};
  let currentKey = null;

  for (const line of lines) {
    const kv = line.match(/^([a-zA-Z_-]+):\s*(.*)$/);
    if (kv && !line.startsWith(' ') && !line.startsWith('\t')) {
      currentKey = kv[1];
      const val = kv[2].trim();
      fields[currentKey] = (val === '>-' || val === '|-' || val === '>' || val === '|') ? '' : val;
    } else if (currentKey && (line.startsWith(' ') || line.startsWith('\t'))) {
      const piece = line.trim();
      if (piece) {
        fields[currentKey] = fields[currentKey] ? `${fields[currentKey]} ${piece}` : piece;
      }
    }
  }

  return {
    name: (fields.name || '').trim(),
    description: (fields.description || '').trim()
  };
}

/**
 * Run repository-wide governance, skills, shared syntax, and animation standalone validation.
 * @param {string} [repoRoot]
 */
export function validateRepo(repoRoot = DEFAULT_ROOT) {
  const errors = [];
  const notes = [];

  // 1. Governance files
  for (const rel of REQUIRED_ROOT_FILES) {
    const full = path.join(repoRoot, rel);
    if (!fs.existsSync(full)) {
      errors.push(`Missing required root file: ${rel}`);
    }
  }

  // 2. Skills validation
  for (const skill of REQUIRED_SKILLS) {
    const skillFile = path.join(repoRoot, 'skills', skill, 'SKILL.md');
    if (!fs.existsSync(skillFile)) {
      errors.push(`Missing required skill file: skills/${skill}/SKILL.md`);
      continue;
    }
    const content = fs.readFileSync(skillFile, 'utf8');
    const fm = parseFrontmatter(content);
    if (!fm) {
      errors.push(`skills/${skill}/SKILL.md is missing YAML frontmatter`);
    } else {
      if (fm.name !== skill) {
        errors.push(`skills/${skill}/SKILL.md frontmatter name "${fm.name}" does not match folder "${skill}"`);
      }
      if (!fm.description || fm.description.length < 15) {
        errors.push(`skills/${skill}/SKILL.md frontmatter description is missing or too short`);
      }
    }
  }

  // 3. Syntax-check every JS file in shared/ and tools/
  const jsFiles = [
    ...walkFiles(path.join(repoRoot, 'shared'), (f) => f.endsWith('.js') || f.endsWith('.mjs')),
    ...walkFiles(path.join(repoRoot, 'tools'), (f) => f.endsWith('.js') || f.endsWith('.mjs'))
  ];
  for (const file of jsFiles) {
    try {
      execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    } catch (err) {
      errors.push(`JS syntax error in ${path.relative(repoRoot, file)}: ${err.stderr?.toString() || err.message}`);
    }
  }
  notes.push(`Checked syntax for ${jsFiles.length} shared/tooling JS files.`);

  // 4. Validate animations/ structure and standalone self-containment
  const animationsRoot = path.join(repoRoot, 'animations');
  if (fs.existsSync(animationsRoot)) {
    for (const cat of fs.readdirSync(animationsRoot, { withFileTypes: true })) {
      if (!cat.isDirectory()) continue;
      if (!ALLOWED_CATEGORIES.includes(cat.name)) {
        errors.push(`Unexpected category folder under animations/: ${cat.name}`);
        continue;
      }
      const catDir = path.join(animationsRoot, cat.name);
      for (const sub of fs.readdirSync(catDir, { withFileTypes: true })) {
        if (!sub.isDirectory()) continue;
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(sub.name)) {
          errors.push(`Animation folder "${cat.name}/${sub.name}" must use lowercase kebab-case`);
        }
        const subDir = path.join(catDir, sub.name);
        if (!fs.existsSync(path.join(subDir, 'src', 'main.js')) && !fs.existsSync(path.join(subDir, 'index.html'))) {
          errors.push(`Animation folder "${cat.name}/${sub.name}" is incomplete (missing src/main.js and index.html)`);
        }
      }
    }
  }

  const animDirs = discoverAnimations(repoRoot);
  if (animDirs.length === 0) {
    notes.push('0 animations discovered (foundation-only mode).');
  } else {
    for (const animDir of animDirs) {
      const rel = path.relative(repoRoot, animDir).replace(/\\/g, '/');
      const indexPath = path.join(animDir, 'index.html');
      const testsDir = path.join(animDir, 'tests');

      const buildRes = buildAnimation(animDir, { repoRoot, check: true });
      if (!buildRes.ok) {
        errors.push(`${rel}: ${buildRes.reason}`);
      }

      if (fs.existsSync(indexPath)) {
        const html = fs.readFileSync(indexPath, 'utf8');
        if (/<script[^>]+src\s*=\s*["']https?:\/\//i.test(html) || /<link[^>]+href\s*=\s*["']https?:\/\//i.test(html)) {
          errors.push(`${rel}/index.html contains external network script/stylesheet URL`);
        }
        if (/<script[^>]+type\s*=\s*["']module["'][^>]+src=/i.test(html)) {
          errors.push(`${rel}/index.html uses external module script (fails under file:// CORS)`);
        }
        if (!html.includes('prefers-reduced-motion')) {
          errors.push(`${rel}/index.html is missing prefers-reduced-motion styles`);
        }
        if (/dsa-debug-drawer|Developer Debug Inspector/.test(html)) {
          errors.push(`${rel}/index.html must not include a developer debug inspector`);
        }
      }

      const testFiles = walkFiles(testsDir, (f) => f.endsWith('.test.js'));
      if (testFiles.length === 0) {
        errors.push(`${rel} is missing automated unit tests in tests/*.test.js`);
      }
    }
    notes.push(`Validated ${animDirs.length} animation folder(s).`);
  }

  return { ok: errors.length === 0, errors, notes };
}

function main() {
  const result = validateRepo(DEFAULT_ROOT);
  for (const note of result.notes) {
    console.log(`INFO: ${note}`);
  }
  if (!result.ok) {
    for (const err of result.errors) {
      console.error(`ERROR: ${err}`);
    }
    process.exit(1);
  }
  console.log('VALIDATION PASSED.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
