/* Codemod: global typography enforcement.
   1. <Text ...> -> <T ...>  (T = app-wide font primitive)
   2. react-native import: drop Text, keep the rest
   3. add  import { T } from '@/lib/T';
   4. styles: remove fontWeight when the same line already sets fontFamily;
      otherwise replace fontWeight:'NNN' with the matching DM Sans face.
   Skips: T.tsx itself, product/[uid].tsx (rewritten by hand). */
const fs = require('fs');
const path = require('path');

const files = [
  'src/app/login.tsx',
  'src/app/(tabs)/index.tsx',
  'src/app/(tabs)/stock.tsx',
  'src/app/(tabs)/moves.tsx',
  'src/app/(tabs)/me.tsx',
  'src/app/(tabs)/_layout.tsx',
  'src/lib/ui.tsx',
];

const weightToFace = w => ({
  400: 'app.sans', 500: 'app.med', 600: 'app.semi',
  700: 'app.bold', 800: 'app.bold', 850: 'app.bold', 900: 'app.bold',
}[Number(w)] || 'app.bold');

for (const f of files) {
  let src = fs.readFileSync(f, 'utf8');

  // 1. JSX swap
  src = src.replace(/<Text(\s|>)/g, '<T$1').replace(/<\/Text>/g, '</T>');

  // 2. import cleanup — remove Text from the react-native import braces
  src = src.replace(/(import\s*\{[^}]*?)\bText,\s*/g, (m, p1) => p1);
  src = src.replace(/(import\s*\{[^}]*?),\s*Text(\s*\})/g, '$1$2');

  // 3. add T import if missing and the file actually renders <T
  if (src.includes('<T') && !src.includes("from '@/lib/T'")) {
    src = src.replace(/(\bimport\s+\{[^}]*\}\s+from\s+'react-native';)/,
      "$1\nimport { T } from '@/lib/T';");
  }

  // 4. style normalization (line-scoped for safety)
  src = src.split('\n').map(line => {
    const hasFamily = /fontFamily:/.test(line);
    const fw = line.match(/fontWeight:\s*'?(\d+)'?,?\s*/);
    if (fw && hasFamily) return line.replace(fw[0], '');
    if (fw && !hasFamily) return line.replace(fw[0], `fontFamily: ${weightToFace(fw[1])}, `);
    return line;
  }).join('\n');

  fs.writeFileSync(f, src);
  console.log('patched', f);
}
