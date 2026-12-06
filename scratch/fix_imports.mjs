import fs from 'fs';
import path from 'path';

const ROOT = 'd:\\Projects\\Fizz-Drop\\fizzdrop-client\\src\\pages';
const TARGET = 'd:\\Projects\\Fizz-Drop\\fizzdrop-client\\src\\components\\common\\LoadingIndicator';

let fixed = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fp = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fp);
    } else if (entry.name.endsWith('.tsx')) {
      let content = fs.readFileSync(fp, 'utf8');
      if (content.includes('<LoadingIndicator') && !/import\s*\{[^}]*\bLoadingIndicator\b[^}]*\}/.test(content)) {
        const rel = path.relative(path.dirname(fp), TARGET).replace(/\\/g, '/');
        content = `import { LoadingIndicator } from '${rel}';\n` + content;
        fs.writeFileSync(fp, content, 'utf8');
        fixed++;
        console.log('Added import:', path.relative(ROOT, fp));
      }
    }
  }
}

walk(ROOT);
console.log('Total fixed:', fixed);
