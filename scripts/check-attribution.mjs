// Rejects AI attribution: commits made as an AI identity, AI co-author or
// session trailers, and "Generated with ..." footers. See "Attribution" in
// AGENTS.md for why.
//
//   node scripts/check-attribution.mjs commit-msg <file>    commit-msg hook
//   node scripts/check-attribution.mjs commits <base> <head> CI: every commit in base..head
//   node scripts/check-attribution.mjs text <label>          CI: the TEXT env var, e.g. a PR description

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const AI_IDENTITY = /noreply@anthropic\.com/i;

const AI_TEXT = [
  {
    pattern:
      /^co-authored-by:.*(@anthropic\.com|@openai\.com|\bclaude (code|opus|sonnet|haiku|fable)\b|\bcodex\b)/im,
    what: "an AI Co-Authored-By trailer",
  },
  { pattern: /^claude-session:/im, what: "a Claude-Session trailer" },
  {
    pattern: /generated (with|by) \[?claude code/i,
    what: 'a "Generated with Claude Code" footer',
  },
  {
    pattern: /claude\.ai\/code\/session_/i,
    what: "a Claude Code session link",
  },
];

const IDENTITY_FIX = [
  "Commit as yourself, not as an AI identity:",
  '  git config user.name "Your Name"',
  '  git config user.email "you@example.com"',
  "then redo the commit (git commit --amend --reset-author for the last one).",
].join("\n");

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" });
}

function textProblems(text) {
  return AI_TEXT.filter(({ pattern }) => pattern.test(text)).map(
    ({ what }) => what,
  );
}

function fail(problems, hint) {
  console.error("No AI attribution in this repo (see AGENTS.md):");
  for (const problem of problems) console.error(`  - ${problem}`);
  if (hint) console.error(`\n${hint}`);
  process.exit(1);
}

function checkCommitMsg(file) {
  // Drop what git strips anyway: comment lines and the `commit -v` diff.
  const message = readFileSync(file, "utf8")
    .split(/^# -+ >8 -+$/m)[0]
    .split("\n")
    .filter((line) => !line.startsWith("#"))
    .join("\n");
  const problems = textProblems(message).map((what) => `message has ${what}`);
  let identityWrong = false;
  for (const role of ["AUTHOR", "COMMITTER"]) {
    const ident = git("var", `GIT_${role}_IDENT`).replace(
      / \d+ [+-]\d{4}\s*$/,
      "",
    );
    if (AI_IDENTITY.test(ident)) {
      problems.push(`${role.toLowerCase()} is ${ident}`);
      identityWrong = true;
    }
  }
  if (problems.length) fail(problems, identityWrong ? IDENTITY_FIX : "");
}

function isCommit(rev) {
  try {
    execFileSync("git", ["cat-file", "-e", `${rev}^{commit}`], {
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
}

function checkCommits(base, head) {
  // A push that creates a branch or rewrites history has no usable base:
  // check the head commit alone.
  const range = isCommit(base) ? [`${base}..${head}`] : ["-1", head];
  const log = git(
    "log",
    "--format=%h%x00%an <%ae>%x00%cn <%ce>%x00%B%x1e",
    ...range,
  );
  const problems = [];
  for (const entry of log.split("\x1e")) {
    if (!entry.trim()) continue;
    const [sha, author, committer, message] = entry.trim().split("\0");
    if (AI_IDENTITY.test(author)) problems.push(`${sha}: author is ${author}`);
    if (AI_IDENTITY.test(committer))
      problems.push(`${sha}: committer is ${committer}`);
    for (const what of textProblems(message))
      problems.push(`${sha}: message has ${what}`);
  }
  if (problems.length)
    fail(
      problems,
      "Rewrite these commits with your own identity and without the AI lines, then force-push.",
    );
}

function checkText(label) {
  const problems = textProblems(process.env.TEXT ?? "").map(
    (what) => `${label} has ${what}`,
  );
  if (problems.length) fail(problems, `Edit the ${label} to remove it.`);
}

const [mode, ...args] = process.argv.slice(2);
if (mode === "commit-msg" && args[0]) checkCommitMsg(args[0]);
else if (mode === "commits" && args[0] && args[1])
  checkCommits(args[0], args[1]);
else if (mode === "text" && args[0]) checkText(args[0]);
else {
  console.error(
    "Usage: check-attribution.mjs commit-msg <file> | commits <base> <head> | text <label>",
  );
  process.exit(2);
}
