/**
 * Decodes saved XDR artifacts offline and prints the whole model as JSON.
 *
 *   npm run example -- [path/to/artifacts.json]
 */
import { readFile } from "node:fs/promises";
import { explain, toJsonModel } from "../src/index.js";

const source =
  process.argv[2] ?? new URL("../test/fixtures/contract-auth.json", import.meta.url);
const model = await explain(JSON.parse(await readFile(source, "utf8")));
console.log(JSON.stringify(toJsonModel(model), null, 2));
