import fs from "fs-extra";
import path from "path";
import chalk from "chalk";
import ora from "ora";
import { execSync } from "child_process";
import { fileURLToPath } from "url";
import { dirname } from "path";

// Fix for __dirname in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export async function addFeature(featureName: string) {
  const spinner = ora(`Adding ${featureName} feature...`).start();

  try {
    // Path to templates folder
    const templatesDir = path.join(__dirname, "../../templates");
    const featureDir = path.join(templatesDir, featureName);

    // Check if feature exists
    if (!fs.existsSync(featureDir)) {
      spinner.fail(chalk.red(`Feature "${featureName}" not found!`));
      console.log(chalk.yellow("\nAvailable features:"));
      const features = fs.readdirSync(templatesDir);
      features.forEach((f) => console.log(chalk.cyan(`  - ${f}`)));
      process.exit(1);
    }

    // Read config
    const configPath = path.join(featureDir, "config.json");
    const config = fs.readJsonSync(configPath);

    // Install dependencies
    if (config.dependencies && config.dependencies.length > 0) {
      spinner.text = "Installing dependencies...";
      const deps = config.dependencies.join(" ");
      execSync(`npm install ${deps}`, { stdio: "inherit" });
    }

    // Copy files
    spinner.text = "Creating files...";
    for (const file of config.files) {
      const sourcePath = path.join(featureDir, file.source);
      const targetPath = path.join(process.cwd(), file.target);

      // Check if file already exists
      if (fs.existsSync(targetPath)) {
        console.log(
          chalk.yellow(`\n⚠️  ${file.target} already exists, skipping...`),
        );
        continue;
      }

      // Create directory if it doesn't exist
      fs.ensureDirSync(path.dirname(targetPath));

      // Copy file
      fs.copyFileSync(sourcePath, targetPath);
      console.log(chalk.green(`✓ Created ${file.target}`));
    }

    spinner.succeed(chalk.green(`${featureName} feature added successfully!`));

    // Show next steps
    if (config.postInstall) {
      console.log(chalk.cyan("\n📋 Next steps:"));
      config.postInstall.forEach((step: string, index: number) => {
        console.log(chalk.gray(`  ${index + 1}. ${step}`));
      });
    }
  } catch (error) {
    spinner.fail(chalk.red("Failed to add feature"));
    console.error(error);
    process.exit(1);
  }
}
