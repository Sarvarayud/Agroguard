import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PYTHON_WINDOWS = "C:\\Users\\Sarva\\AppData\\Local\\Programs\\Python\\Python38\\python.exe";

export function resolvePythonBin() {
  if (process.env.PYTHON_BIN) return process.env.PYTHON_BIN;
  if (process.platform === "win32" && fs.existsSync(DEFAULT_PYTHON_WINDOWS)) {
    return DEFAULT_PYTHON_WINDOWS;
  }
  return "python";
}

export function runPythonJson(relativeScriptPath, args = [], stdinPayload = null, timeoutMs = 30000) {
  const scriptPath = path.resolve(__dirname, "../../..", relativeScriptPath);
  const pythonBin = resolvePythonBin();

  return new Promise((resolve, reject) => {
    const child = spawn(pythonBin, [scriptPath, ...args], {
      cwd: path.dirname(scriptPath),
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("Python ML inference timed out"));
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        return reject(new Error(stderr.trim() || `Python exited with code ${code}`));
      }
      try {
        resolve(JSON.parse(stdout.trim()));
      } catch (err) {
        reject(new Error(`Invalid JSON from Python: ${stdout.trim()}`));
      }
    });

    if (stdinPayload !== null) {
      child.stdin.write(typeof stdinPayload === "string" ? stdinPayload : JSON.stringify(stdinPayload));
    }
    child.stdin.end();
  });
}
