// The one way the OpenCode entry reaches the bash hooks under hooks/: each is fed the JSON Claude
// Code would send it, with ONELOOP_CLIENT naming OpenCode, and what it prints comes back as text.
import { spawn } from "node:child_process"
import path from "node:path"
import { fileURLToPath } from "node:url"

export const pluginRoot = fileURLToPath(new URL("..", import.meta.url))

// runBash: what bash prints for these arguments and this input; a run that cannot start gives a
// line saying so, never a rejection (a hook never blocks on its own bug).
function runBash(args, run) {
  return new Promise((resolve) => {
    const env = { ...process.env, ONELOOP_CLIENT: "OpenCode" }
    const child = spawn("bash", args, { cwd: run.cwd, env, timeout: 20000 })
    let stdout = ""
    child.stdout.on("data", (chunk) => { stdout += chunk })
    child.on("error", (error) => resolve(`oneloop: ${run.label} did not run (${error.message})`))
    child.stdin.on("error", (error) => resolve(`oneloop: ${run.label} closed its input (${error.message})`))
    child.on("close", () => resolve(stdout))
    child.stdin.end(run.input ?? "")
  })
}

// runHook: what one hook script prints for the JSON it is fed.
export function runHook(hook) {
  const script = path.join(pluginRoot, "hooks", hook.script)
  return runBash([script, ...(hook.args ?? [])], { cwd: hook.cwd, input: JSON.stringify(hook.payload), label: hook.script })
}

// contextOf: the additionalContext in a hook's JSON output, its plain text otherwise.
function contextOf(stdout, script) {
  const text = stdout.trim()
  if (!text.startsWith("{")) return text
  try {
    return JSON.parse(text).hookSpecificOutput?.additionalContext ?? ""
  } catch (error) {
    return `oneloop: ${script} printed unreadable JSON (${error.message})`
  }
}

export async function hookContext(hook) {
  return contextOf(await runHook(hook), hook.script)
}

// logLine: one line in the progress log the hooks write, through hooks/progress-log.sh, for what
// the entry itself could not do.
export function logLine(directory, text) {
  const progressLog = path.join(pluginRoot, "hooks", "progress-log.sh")
  return runBash(["-c", '. "$1" && append_log "$2" "$3"', "oneloop", progressLog, path.basename(directory), text], { cwd: directory, label: "progress-log.sh" })
}
