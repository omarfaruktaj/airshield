const fs = require('fs');
const path = require('path');

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walkDir(dirPath, callback) : callback(path.join(dir, f));
  });
}

const entityMap = {
  'ScheduleRule.test.ts': 'ScheduleRule',
  'BlocklistSource.test.ts': 'BlocklistSource',
  'FilterRule.test.ts': 'FilterRule',
  'VpnStats.test.ts': 'VpnStats',
  'VpnConfig.test.ts': 'VpnConfig'
};

function fixFile(filePath) {
  if (!filePath.endsWith('.ts') && !filePath.endsWith('.tsx')) return;
  let content = fs.readFileSync(filePath, 'utf-8');
  let originalContent = content;

  // 1. Fix unwrap(unwrap(...))
  while (content.includes('unwrap(unwrap(')) {
    content = content.replace(/unwrap\(unwrap\(([\s\S]*?)\)\)/g, 'unwrap($1)');
  }

  // 2. Fix missing closing paren for unwrap(Class.create({ ... })
  content = content.replace(/unwrap\((FilterRule|VpnStats|BlocklistSource|ScheduleRule|VpnConfig)\.create\(([\s\S]*?)\n\s*\}\);/g, 'unwrap($1.create($2\n    }));');

  // 3. Fix the plain object assignment that should be unwrap(Class.create(...))
  const fileName = path.basename(filePath);
  const className = entityMap[fileName];
  if (className) {
    const pattern = new RegExp(`const (result|source|rule|config) = \\{\\n([\\s\\S]*?)\\n\\s*\\}(\\);|;)`, 'g');
    content = content.replace(pattern, (match, varName, body, terminator) => {
      // If it's followed by result.ok, we probably want Result, not unwrapped.
      if (content.includes(`${varName}.ok`)) {
        return `const ${varName} = ${className}.create({\n${body}\n    })${terminator === ');' ? ')' : ''};`;
      } else {
        return `const ${varName} = unwrap(${className}.create({\n${body}\n    }))${terminator === ');' ? ')' : ''};`;
      }
    });
  }

  // 4. Fix Mock classes closed prematurely
  content = content.replace(/return ok\(added\);\s*\}\s*\}/g, 'return ok(added);\n  }\n');
  content = content.replace(/return ok\(added\);\s*\}\n\s*async/g, 'return ok(added);\n  }\n\n  async');
  content = content.replace(/added\+\+;\s*\}\s*\}/g, 'added++;\n    }\n');

  // Fix expect(result);.toBe(...)
  content = content.replace(/expect\((.*?)\);\.(toBe|toEqual|toHaveLength|toMatchObject|toBeTruthy|toBeFalsy|toBeDefined|toBeUndefined|toContain|toThrow)\(/g, 'expect($1).$2(');

  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf-8');
    console.log('Fixed', filePath);
  }
}

walkDir(path.join(process.cwd(), 'tests'), fixFile);
console.log('Done fixing tests');
