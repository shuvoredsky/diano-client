import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import openapiTS, { astToString } from 'openapi-typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const openapiPath = path.resolve(__dirname, '../../diano-server/openapi.json');
const outputDir = path.resolve(__dirname, '../src/lib/api/generated');
const outputPath = path.join(outputDir, 'schema.d.ts');

if (!fs.existsSync(openapiPath)) {
  console.error(`OpenAPI spec not found at: ${openapiPath}`);
  process.exit(1);
}

const rawSpec = fs.readFileSync(openapiPath, 'utf8');
const schema = JSON.parse(rawSpec);

fs.mkdirSync(outputDir, { recursive: true });
const ast = await openapiTS(schema);
const contents = astToString(ast);

fs.writeFileSync(outputPath, contents, 'utf8');
console.log(`Generated ${outputPath} (${contents.length} bytes)`);
