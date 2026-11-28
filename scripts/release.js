const { execSync } = require("child_process");
const fs = require("fs");

const releaseType = process.argv[2];
const allowedTypes = ["patch", "minor", "major"];

let stashCreated = false;
const stashName = `release-backup-${Date.now()}`;

function run(command) {
  console.log(`\n$ ${command}`);
  execSync(command, { stdio: "inherit" });
}

function getOutput(command) {
  return execSync(command, { encoding: "utf8" }).trim();
}

try {
  if (!allowedTypes.includes(releaseType)) {
    throw new Error("Usage: npm run release -- <patch|minor|major>");
  }

  // Check for pending changes
  const status = getOutput("git status --porcelain");

  // Stash all changes, including untracked files
  if (status) {
    console.log("\nStashing existing changes...");
    run(`git stash push -u -m "${stashName}"`);
    stashCreated = true;
  }

  // Run validation
  run("npm test --if-present");
  run("npm run build --if-present");

  // Update package version and lockfile
  run(`npm version ${releaseType} --no-git-tag-version`);

  const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

  const packageName = packageJson.name;
  const version = packageJson.version;
  const tag = `v${version}`;

  // Default commit message
  const commitMessage = `chore(release): publish ${packageName} v${version}`;

  // Commit release
  run("git add -A");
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
  process.exitCode = 1;
} finally {
  // Restore previously stashed changes
  if (stashCreated) {
    console.log("\nRestoring previously stashed changes...");

    try {
      // Find the exact stash created by this release
      const stashList = getOutput("git stash list");

      const stashEntry = stashList
        .split("\n")
        .find((entry) => entry.includes(stashName));

      if (stashEntry) {
        const stashRef = stashEntry.match(/^(stash@\{\d+\})/);

        if (stashRef) {
          run(`git stash apply ${stashRef[1]}`);
          console.log("\nChanges restored successfully!");

          // Drop only after successful restoration
          run(`git stash drop ${stashRef[1]}`);
        }
      } else {
        console.log("No matching stash found. Nothing to restore.");
      }
    } catch (error) {
      console.error("\nStash restoration failed.");
      console.error("Your changes are preserved in Git stash.");
      console.error("Run git stash list to locate them.");
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}
