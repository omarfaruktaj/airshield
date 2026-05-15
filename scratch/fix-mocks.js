const fs = require('fs');
const path = require('path');

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walkDir(dirPath, callback) : callback(path.join(dir, f));
  });
}

function fixFile(filePath) {
  if (!filePath.endsWith('.ts') && !filePath.endsWith('.tsx')) return;
  let content = fs.readFileSync(filePath, 'utf-8');
  let originalContent = content;

  // Fix exportRules unbalanced braces/parens
  content = content.replace(/rules: this\._rules\.map\(\(r\) => \(\{([\s\S]*?)\}\)\),\s*\}\)\);/g, 'rules: this._rules.map((r) => ({$1})),\n    });');
  
  // Fix toggleRule if it has extra brace
  content = content.replace(/return ok\(toggled\);\s*\}\)\);/g, 'return ok(toggled);\n  }');
  
  // Fix removeRulesBySource if it has extra brace
  content = content.replace(/return ok\(count\);\s*\}\)\);/g, 'return ok(count);\n  }');

  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf-8');
    console.log('Fixed Mock repo in', filePath);
  }
}

walkDir(path.join(process.cwd(), 'tests'), fixFile);
console.log('Done fixing Mocks');
