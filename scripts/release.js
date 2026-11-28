
const { execSync } = require("child_process");
const fs = require("fs");

const releaseType = process.argv[2];
const allowedTypes = ["patch", "minor", "major"];

function run(command) {
  console.log(`\n$ ${command}`);
  execSync(command, { stdio: "inherit" });
}

try {
  if (!allowedTypes.includes(releaseType)) {
    throw new Error("Usage: npm run release -- <patch|minor|major>");
  }

  // Check working directory
  const status = execSync("git status --porcelain").toString().trim();

  if (status) {
    throw new Error("Working directory is not clean.");
  }

  // Run validation
  run("npm test --if-present");
  run("npm run build --if-present");

  // Update package version and lockfile
  run(`npm version ${releaseType} --no-git-tag-version`);

  const packageJson = JSON.parse(
    fs.readFileSync("package.json", "utf8")
  );

  const packageName = packageJson.name;
  const version = packageJson.version;
  const tag = `v${version}`;

  // Default commit message
  const commitMessage =
    `chore(release): publish ${packageName} v${version}`;

  // Commit release
  run("git add package.json package-lock.json");
  run(`git commit -m "${commitMessage}"`);

  // Create annotated tag
  run(`git tag -a ${tag} -m "${commitMessage}"`);

  console.log("\n================================");
  console.log("Release prepared successfully!");
  console.log(`Package: ${packageName}`);
  console.log(`Version: ${version}`);
  console.log(`Commit: ${commitMessage}`);
  console.log(`Tag: ${tag}`);
  console.log("================================");

  console.log("\nTo publish and push:");
  console.log("npm publish");
  console.log("git push origin HEAD --follow-tags");

} catch (error) {
  console.error("\nRelease failed:", error.message);
  process.exit(1);
}
