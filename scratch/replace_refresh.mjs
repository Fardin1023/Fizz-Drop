import fs from 'fs';
import path from 'path';

const ROOT = 'd:\\Projects\\Fizz-Drop\\fizzdrop-client\\src\\pages';
const APPLY = process.argv.includes('--apply');

const BUTTON_RE = /<button\b(?:(?!<\/button>).)*?<RefreshCw\b(?:(?!<\/button>).)*?<\/button>/gs;
const SPIN_VAR_RE = /\$\{([a-zA-Z0-9_?.]+)\s*\?\s*['"][^'"]*animate-spin/;
const ICON_SIZE_RE = /\b(w-\d+(?:\.\d+)?\s+h-\d+(?:\.\d+)?|h-\d+(?:\.\d+)?\s+w-\d+(?:\.\d+)?)\b/;

const NON_REFRESH_KEYWORDS = [
  'auto', 'regenerate', 'sync', 'type="submit"', "type='submit'",
  'export', 'save', 'pay', 'purge', 'reset', 'submit', 're-verify',
  'deactivate', 'approve', 'reject', 'create', 'add '
];

function detectLoadingVar(content, btnText) {
  const m = SPIN_VAR_RE.exec(btnText);
  if (m) return m[1];
  for (const candidate of ['isRefreshing', 'loading', 'isLoading', 'fetching']) {
    if (new RegExp(`\\bconst\\s*\\[\\s*${candidate}\\s*,`).test(content)) {
      return candidate;
    }
  }
  return 'false';
}

function getImportPath(filePath) {
  const target = 'd:\\Projects\\Fizz-Drop\\fizzdrop-client\\src\\components\\common\\LoadingIndicator';
  return path.relative(path.dirname(filePath), target).replace(/\\/g, '/');
}

function walk(dir) {
  let results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results = results.concat(walk(full));
    else if (entry.name.endsWith('.tsx')) results.push(full);
  }
  return results.sort();
}

let totalFiles = 0;
let totalReplacements = 0;

for (const fp of walk(ROOT)) {
  const content = fs.readFileSync(fp, 'utf8');
  if (!content.includes('<RefreshCw')) continue;

  const matches = [...content.matchAll(BUTTON_RE)];
  if (!matches.length) continue;

  const fileRepls = [];
  let newContent = content;
  let offset = 0;

  for (const m of matches) {
    const btn = m[0];
    const lower = btn.toLowerCase();
    const isRefresh =
      lower.includes('refresh') &&
      !NON_REFRESH_KEYWORDS.some((k) => lower.includes(k));

    if (!isRefresh) {
      console.log(`[SKIP] ${path.basename(fp)}: ${btn.split('\n')[0].slice(0, 80)}`);
      continue;
    }

    const loadingVar = detectLoadingVar(content, btn);
    const sizeM = ICON_SIZE_RE.exec(btn);
    const iconSize = sizeM ? sizeM[1] : 'w-4 h-4';
    const replacement = `<LoadingIndicator loading={Boolean(${loadingVar})} iconClassName="${iconSize}" />`;

    const start = m.index + offset;
    const end = start + btn.length;
    newContent = newContent.slice(0, start) + replacement + newContent.slice(end);
    offset += replacement.length - btn.length;
    fileRepls.push({ loadingVar, iconSize });
  }

  if (!fileRepls.length) continue;

  totalFiles++;
  totalReplacements += fileRepls.length;
  console.log(`[PATCH] ${path.relative(ROOT, fp)} (${fileRepls.length}): ${fileRepls.map((r) => `${r.loadingVar}(${r.iconSize})`).join(', ')}`);

  if (APPLY) {
    if (!newContent.includes('LoadingIndicator')) {
      const impPath = getImportPath(fp);
      const impStmt = `import { LoadingIndicator } from '${impPath}';`;
      const impMatches = [...newContent.matchAll(/^import\s+[\s\S]*?;?\s*$/gm)];
      if (impMatches.length) {
        const last = impMatches[impMatches.length - 1];
        const insPos = last.index + last[0].length;
        newContent = newContent.slice(0, insPos) + '\n' + impStmt + newContent.slice(insPos);
      } else {
        newContent = impStmt + '\n' + newContent;
      }
    }
    fs.writeFileSync(fp, newContent, 'utf8');
  }
}

console.log(`\nSummary: ${totalReplacements} refresh buttons in ${totalFiles} files (${APPLY ? 'APPLIED' : 'DRY RUN'}).`);
