import fs from 'fs';
import path from 'path';
import pdfParse from 'pdf-parse';

async function run() {
  const dir = path.resolve('public/assets/aistudio');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.pdf'));
  for (const file of files) {
    const filePath = path.join(dir, file);
    const dataBuffer = fs.readFileSync(filePath);
    try {
      const parsed = await pdfParse(dataBuffer);
      console.log(`\n=== FILE: ${file} (Pages: ${parsed.numpages}) ===`);
      const lines = parsed.text.split('\n').map(l => l.trim()).filter(Boolean);
      // Print first 40 lines or lines matching course patterns
      for (let i = 0; i < Math.min(60, lines.length); i++) {
        console.log(lines[i]);
      }
    } catch (err) {
      console.error(`Error parsing ${file}:`, err);
    }
  }
}

run();
