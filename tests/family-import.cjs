const ts = require("typescript"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
require.extensions[".ts"] = (module, path) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(path, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
    path,
  );

const {
  normalisePhone,
  normaliseEmail,
  parseFlag,
  validateGuardianRows,
  validateFamilyLinkRows,
} = require("../src/lib/import/family.ts");

/* ---------------------------------------------------------------- */
/* Phone normalisation — the join key for guardians                  */
/* ---------------------------------------------------------------- */

assert.equal(normalisePhone("08031234567"), "2348031234567");
assert.equal(normalisePhone("+234 803 123 4567"), "2348031234567");
assert.equal(normalisePhone("2348031234567"), "2348031234567");
assert.equal(normalisePhone("0803-123-4567"), "2348031234567");
assert.equal(normalisePhone(""), "");
assert.equal(normalisePhone("   "), "");
assert.equal(normalisePhone("0803123456"), "0803123456", "short numbers are left alone so validation can reject them");
assert.equal(normaliseEmail("  Ngozi.Obi@Example.COM "), "ngozi.obi@example.com");

/* ---------------------------------------------------------------- */
/* Flags                                                             */
/* ---------------------------------------------------------------- */

assert.equal(parseFlag("yes", false), true);
assert.equal(parseFlag("Y", false), true);
assert.equal(parseFlag("true", false), true);
assert.equal(parseFlag("1", false), true);
assert.equal(parseFlag("no", true), false);
assert.equal(parseFlag("", true), true, "an empty flag falls back to the caller's default");
assert.equal(parseFlag("maybe", false), false);

/* ---------------------------------------------------------------- */
/* Guardian rows                                                     */
/* ---------------------------------------------------------------- */

const guardians = validateGuardianRows([
  { full_name: "Ngozi Obi", phone: "08031234567", email: "Ngozi.Obi@Example.com" },
  { full_name: "", phone: "08031234567", email: "dupe@example.com" },
  { full_name: "Chinedu Obi", phone: "abc", email: "not-an-email" },
  { full_name: "Adaeze Okoro", phone: "+234 803 123 4567", email: "" },
]);

assert.equal(guardians[0].errors.length, 0, "a complete guardian row is valid");
assert.equal(guardians[0].values.email, "ngozi.obi@example.com", "email is stored lower-cased");
assert.equal(guardians[0].line, 2, "line numbers point at the CSV row, not the array index");

assert.ok(guardians[1].errors.some((error) => error.includes("full_name is required")));
assert.ok(guardians[1].errors.some((error) => error.includes("Duplicate guardian phone")), "the same adult twice in one file is ambiguous");

assert.ok(guardians[2].errors.some((error) => error.includes("valid mobile number")));
assert.ok(guardians[2].errors.some((error) => error.includes("not a valid address")));

assert.ok(
  guardians[3].errors.some((error) => error.includes("Duplicate guardian phone")),
  "0803… and +234803… are the same person"
);

// A guardian with no email is allowed at import time; it only blocks the invitation later.
const noEmail = validateGuardianRows([{ full_name: "Grace Ameh", phone: "08035550000", email: "" }]);
assert.equal(noEmail[0].errors.length, 0);

/* ---------------------------------------------------------------- */
/* Family links                                                      */
/* ---------------------------------------------------------------- */

const context = {
  admissions: new Set(["upwa/2024/018"]),
  guardianPhones: new Set([normalisePhone("08031234567")]),
};

const links = validateFamilyLinkRows(
  [
    { admission_number: "UPWA/2024/018", guardian_phone: "08031234567", relationship: "Mother" },
    { admission_number: "UPWA/2024/999", guardian_phone: "08031234567", relationship: "Mother" },
    { admission_number: "UPWA/2024/018", guardian_phone: "08039999999", relationship: "Father" },
    { admission_number: "UPWA/2024/018", guardian_phone: "08031234567", relationship: "" },
  ],
  context
);

assert.equal(links[0].errors.length, 0, "a pupil already imported links to a guardian already on file");
assert.equal(links[0].values.is_primary_payer, "NO", "primary payer defaults to NO");
assert.equal(links[0].values.can_authorize_pickup, "YES", "collection defaults to YES");

assert.ok(links[1].errors.some((error) => error.includes("already imported into this division")));
assert.ok(links[2].errors.some((error) => error.includes("does not match any guardian on file")));
assert.ok(links[3].errors.some((error) => error.includes("relationship is required")));

const duplicatePair = validateFamilyLinkRows(
  [
    { admission_number: "UPWA/2024/018", guardian_phone: "08031234567", relationship: "Mother" },
    { admission_number: "upwa/2024/018", guardian_phone: "+2348031234567", relationship: "Mother" },
  ],
  context
);
assert.equal(duplicatePair[0].errors.length, 0);
assert.ok(
  duplicatePair[1].errors.some((error) => error.includes("linked twice")),
  "the same pupil and guardian twice in one file is caught even with different number formats"
);

// The guardian file in the same batch has not been committed yet: say so plainly.
const pending = validateFamilyLinkRows(
  [{ admission_number: "UPWA/2024/018", guardian_phone: "08070000000", relationship: "Aunt" }],
  { ...context, pendingGuardianPhones: new Set([normalisePhone("08070000000")]) }
);
assert.ok(
  pending[0].errors.some((error) => error.includes("import the guardians first")),
  "a guardian waiting in the same batch gets an actionable message"
);

const flags = validateFamilyLinkRows(
  [{
    admission_number: "UPWA/2024/018",
    guardian_phone: "08031234567",
    relationship: "Father",
    is_primary_payer: "YES",
    can_authorize_pickup: "no",
  }],
  context
);
assert.equal(flags[0].values.is_primary_payer, "YES");
assert.equal(flags[0].values.can_authorize_pickup, "NO");

const blank = validateFamilyLinkRows([{}], { admissions: new Set(), guardianPhones: new Set() });
assert.ok(blank[0].errors.some((error) => error.includes("admission_number is required")));
assert.ok(blank[0].errors.some((error) => error.includes("guardian_phone is required")));
assert.ok(blank[0].errors.some((error) => error.includes("relationship is required")));

console.log("Guardian and family-link import validation, phone normalisation and flag parsing tests passed.");
