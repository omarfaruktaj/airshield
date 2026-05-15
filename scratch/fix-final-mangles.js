const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(file));
    } else if (file.endsWith('.ts')) {
      results.push(file);
    }
  });
  return results;
}

const testFiles = walk('tests');

testFiles.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let original = content;

  // Fix line-only })); that should be });
  // But be careful not to fix ones that close a multi-line unwrap on an it/describe line
  // Actually, in these tests, })); on a line by itself is ALMOST ALWAYS wrong.
  content = content.replace(/^(\s*)}\)\);(\s*)$/gm, '$1});$2');
  
  // Fix line-only })), that should be }),
  content = content.replace(/^(\s*)}\)\),(\s*)$/gm, '$1}),$2');

  // Fix return newRule; in mocks
  content = content.replace(/return newRule;/g, 'return ok(newRule);');

  if (content !== original) {
    console.log(`Fixed ${file}`);
    fs.writeFileSync(file, content);
  }
});
