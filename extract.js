const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');

async function run() {
  const dir = path.resolve('public/assets/aistudio');
  if (!fs.existsSync(dir)) {
    console.log('Directory not found:', dir);
    return;
  }
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.pdf'));
  console.log(`Found ${files.length} PDFs.`);
  for (const file of files) {
    const filePath = path.join(dir, file);
    const dataBuffer = fs.readFileSync(filePath);
    try {
      const parsed = await pdfParse(dataBuffer);
      console.log(`\n=== FILE: ${file} (Pages: ${parsed.numpages}) ===`);
      const lines = parsed.text.split('\n').map(l => l.trim()).filter(Boolean);
      for (let i = 0; i < Math.min(25, lines.length); i++) {
        console.log(lines[i]);
      }
    } catch (err) {
      console.error(`Error parsing ${file}:`, err);
    }
  }
}

run();
