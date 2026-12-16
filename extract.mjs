import fs from 'fs';
import path from 'path';
import * as pdfParseMod from 'pdf-parse';

async function run() {
  const filePath = path.resolve('public/assets/aistudio/CSE_429575de.pdf');
  const dataBuffer = fs.readFileSync(filePath);
  const uint8 = new Uint8Array(dataBuffer);
  const parser = new pdfParseMod.PDFParse(uint8);
  const text = await parser.getText();
  console.log('Text result:', text);
}

run();
