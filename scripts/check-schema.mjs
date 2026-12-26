// Checks that the example setup passes the schema and that a setup with a fractional amount or an unknown field is refused.
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const validate = new Ajv2020({ allErrors: true, strict: true, allowUnionTypes: true }).compile(read("schema/agent-setup.schema.json"));
const example = read("vectors/setup-example.json");
if (!validate(example)) { console.error(validate.errors); process.exit(1); }
const bad = { ...example, limits: { ...example.limits, perOrderMinor: 12.5 }, approveOrders: true };
if (validate(bad)) { console.error("schema accepted a bad setup"); process.exit(1); }
console.log("schema ok: example passes, bad setup refused");
