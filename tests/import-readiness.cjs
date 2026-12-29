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

const { gradeReadiness, blockedSnapshot } = require("../src/lib/import/readiness.ts");

/** A school that is fully set up, which each test then spoils in one specific way. */
function readySchool(overrides) {
  return {
    divisionLabel: "Secondary",
    schemaReady: true,
    schemaNote: "",
    familyImportReady: true,
    hasCurrentPeriod: true,
    classCount: 6,
    pupilCount: 420,
    staffCount: 38,
    guardianCount: 500,
    linkCount: 480,
    pupilsWithoutGuardian: 0,
    guardiansWithoutEmail: 0,
    guardiansWithoutSignIn: 120,
    invitationsConfigured: true,
    ...overrides,
  };
}

const find = (report, id) => report.checks.find((check) => check.id === id);

/* ---------------------------------------------------------------- */
/* A healthy school passes with nothing to fix                       */
/* ---------------------------------------------------------------- */

{
  const report = gradeReadiness(readySchool());
  assert.equal(report.ready, true);
  assert.equal(report.headline, "Everything the real upload depends on is in place.");
  assert.equal(
    report.checks.filter((check) => check.status !== "ready").length,
    0,
    "a fully prepared school must not raise warnings",
  );
  assert.equal(report.checks[0].id, "database", "the database check always comes first");
}

/* ---------------------------------------------------------------- */
/* A silent database stops everything, and stops it honestly         */
/* ---------------------------------------------------------------- */

{
  const report = gradeReadiness(
    blockedSnapshot("Secondary", "The database did not answer: connection refused"),
  );
  assert.equal(report.ready, false);
  assert.equal(report.checks.length, 1, "do not report zeroes as if they were findings");
  assert.equal(report.checks[0].id, "database");
  assert.equal(report.checks[0].status, "blocked");
  assert.match(report.checks[0].detail, /connection refused/);
  assert.match(report.checks[0].fix, /paused/i);
}

{
  const report = gradeReadiness(blockedSnapshot("Secondary", ""));
  assert.match(report.checks[0].detail, /did not answer/, "fall back to plain words, never an empty detail");
}

/* ---------------------------------------------------------------- */
/* The three things that block a pupil upload                        */
/* ---------------------------------------------------------------- */

{
  const report = gradeReadiness(readySchool({ hasCurrentPeriod: false }));
  const check = find(report, "academic-period");
  assert.equal(check.status, "blocked");
  assert.match(check.detail, /no current session and term/i);
  assert.equal(report.ready, false);
  assert.equal(report.headline, "1 thing must be fixed before the real data goes in.");
}

{
  const report = gradeReadiness(readySchool({ classCount: 0 }));
  const check = find(report, "classes");
  assert.equal(check.status, "blocked");
  assert.match(check.fix, /class_name/, "say which column has to match");
  assert.equal(report.ready, false);
}

{
  const report = gradeReadiness(readySchool({ familyImportReady: false }));
  const check = find(report, "family-import");
  assert.equal(check.status, "blocked");
  assert.match(check.fix, /20261228120000_family_import\.sql/, "name the migration to apply");
  assert.equal(report.ready, false);
}

{
  const report = gradeReadiness(readySchool({ familyImportReady: null }));
  assert.equal(find(report, "family-import").status, "attention", "an inconclusive probe is a warning, not a pass");
  assert.equal(report.ready, true, "an inconclusive probe must not block the upload");
}

{
  const report = gradeReadiness(readySchool({ invitationsConfigured: false }));
  assert.equal(find(report, "invitations").status, "blocked");
  assert.match(find(report, "invitations").detail, /SUPABASE_SERVICE_ROLE_KEY/);
}

{
  const report = gradeReadiness(
    readySchool({ hasCurrentPeriod: false, classCount: 0, familyImportReady: false }),
  );
  assert.equal(report.headline, "3 things must be fixed before the real data goes in.");
}

/* ---------------------------------------------------------------- */
/* The two things that quietly strand families                       */
/* ---------------------------------------------------------------- */

{
  const report = gradeReadiness(readySchool({ guardianCount: 500, linkCount: 0 }));
  const check = find(report, "family-links");
  assert.equal(check.status, "attention");
  assert.match(check.detail, /420 pupils have no parent or guardian linked/);
  assert.match(check.detail, /cannot see their child/, "say what breaks, not just the count");
  assert.match(check.fix, /guardians file, then the family links file/);
}

{
  const report = gradeReadiness(readySchool({ pupilsWithoutGuardian: 12 }));
  assert.match(find(report, "family-links").detail, /12 pupils have no parent or guardian linked/);
}

{
  const report = gradeReadiness(readySchool({ pupilsWithoutGuardian: 1, linkCount: 479 }));
  assert.match(find(report, "family-links").detail, /^1 pupil has no parent/, "singular reads correctly");
}

{
  const report = gradeReadiness(readySchool({ guardiansWithoutEmail: 3 }));
  const check = find(report, "guardian-email");
  assert.equal(check.status, "attention");
  assert.match(check.detail, /3 guardians have no email address/);
  assert.match(check.detail, /cannot be invited/);
  assert.equal(report.ready, true, "a missing email is not a reason to block the pupil upload");
}

{
  const report = gradeReadiness(readySchool({ guardiansWithoutEmail: 1 }));
  assert.match(find(report, "guardian-email").detail, /^1 guardian has no email address/);
}

{
  const report = gradeReadiness(readySchool({ guardianCount: 0, guardiansWithoutEmail: 0 }));
  assert.equal(find(report, "guardian-email"), undefined, "no guardians means no email warning");
}

/* ---------------------------------------------------------------- */
/* An empty school is not described as broken                        */
/* ---------------------------------------------------------------- */

{
  const report = gradeReadiness(
    readySchool({ pupilCount: 0, staffCount: 0, guardianCount: 0, linkCount: 0, guardiansWithoutSignIn: 0, pupilsWithoutGuardian: null }),
  );
  assert.equal(report.ready, true, "an empty school is ready to receive its first file");
  assert.equal(find(report, "pupils").status, "attention");
  assert.equal(find(report, "staff").status, "attention");
  assert.equal(find(report, "family-links"), undefined, "do not demand links before there are pupils");
  assert.equal(find(report, "sign-in"), undefined, "do not chase invitations before there are guardians");
  assert.match(report.headline, /^Ready to import, with /);
}

/* ---------------------------------------------------------------- */
/* Invitations are only chased once there is someone to invite       */
/* ---------------------------------------------------------------- */

{
  const report = gradeReadiness(readySchool({ guardiansWithoutSignIn: 500 }));
  const check = find(report, "sign-in");
  assert.equal(check.status, "attention");
  assert.match(check.detail, /None of the 500 guardians has been invited yet/);
}

{
  const report = gradeReadiness(readySchool({ guardiansWithoutSignIn: 1 }));
  assert.match(find(report, "sign-in").detail, /499 guardians have a sign-in; 1 still to invite/);
}

/* ---------------------------------------------------------------- */
/* The checks are ordered the way the data has to be loaded          */
/* ---------------------------------------------------------------- */

{
  const ids = gradeReadiness(readySchool()).checks.map((check) => check.id);
  const order = ["database", "family-import", "academic-period", "classes", "pupils", "staff"];
  assert.deepEqual(ids.slice(0, order.length), order, "readiness mirrors the documented load order");
}

/* ---------------------------------------------------------------- */
/* The screen is wired to the route                                   */
/* ---------------------------------------------------------------- */

{
  const route = fs.readFileSync("src/app/api/portal/import/readiness/route.ts", "utf8");
  assert.match(route, /requirePortalAccess\(division, \["registry\.manage"\]\)/, "readiness needs registry.manage");
  assert.match(route, /from\("data_import_jobs"\)/, "probe the import tables first");
  assert.match(route, /PGRST202/, "detect a missing import function by its PostgREST code");
  assert.doesNotMatch(route, /\.insert\(|\.update\(|\.delete\(/, "the readiness check must never write");

  const panel = fs.readFileSync("src/app/portal/portal-workspace.tsx", "utf8");
  assert.match(panel, /\/api\/portal\/import\/readiness\?division=/, "the import panel must call the route");
  assert.match(panel, /Before the real data goes in/, "the panel must label the check");
  assert.match(panel, /blocks the upload/, "the panel must distinguish blocking checks from warnings");

  // The importer had its own tab added because guardians and family links were
  // hidden underneath the pupils tab, where nobody looked for them.
  assert.match(panel, /import: \["registry\.manage"\]/, "the Import data tab needs registry.manage");
  assert.match(panel, /item === "import" \? "Import data"/, "the tab must be labelled Import data");
  assert.match(panel, /view === "import" \?/, "the tab must render its own branch");
  assert.equal(
    (panel.match(/<ImportPanel/g) || []).length,
    1,
    "ImportPanel must be rendered in exactly one place",
  );
  assert.match(panel, /view === "import"[\s\S]{0,400}ImportPanel division=\{division\} onComplete=\{loadModuleData\}/, "the tab must own the panel");
  assert.doesNotMatch(
    panel,
    /canCreate && <ImportPanel/,
    "the panel must no longer be nested inside the pupils registry",
  );
  assert.match(panel, /Choose one school division/, "the tab must explain the All-schools case");
}

/* ---------------------------------------------------------------- */
/* Duplicate checks are school-wide, because the database is        */
/* ---------------------------------------------------------------- */

{
  const route = fs.readFileSync("src/app/api/portal/import/route.ts", "utf8");
  assert.match(
    route,
    /from\("students"\)\.select\("admission_number, first_name, last_name, date_of_birth"\)\.limit\(20000\)/,
    "admission_number is UNIQUE school-wide, so the duplicate check cannot be filtered by division",
  );
  assert.match(
    route,
    /from\("staff_profiles"\)\.select\("staff_number"\)\.limit\(20000\)/,
    "staff_number is UNIQUE school-wide for the same reason",
  );
}

console.log("import readiness: all assertions passed");
