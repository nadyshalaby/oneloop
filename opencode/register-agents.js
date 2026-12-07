// registerAgents: every agents/<name>.md, the Claude Code plugin's helpers, as the OpenCode subagent
// oneloop:<name>, sent through the `subagent` tool: its description, its body as the system
// prompt, its maxTurns as the step cap, and its tools as the only actions it may take (OpenCode's
// own explore agent is built the same way: deny everything, then allow each tool; the last
// matching rule wins). Returns the ids it added.
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import { readFrontMatter } from "./front-matter.js"
import { pluginRoot } from "./run-hook.js"

// The OpenCode permission action each Claude Code tool name in a `tools:` line stands for.
const ACTION_OF_TOOL = { Read: "read", Grep: "grep", Glob: "glob", Bash: "shell", Edit: "edit", Write: "edit", WebFetch: "webfetch", WebSearch: "websearch" }

// OpenCode's default for env files, put back after the deny-all, as its explore agent does.
const ENV_FILE_RULES = [
  { action: "read", resource: "*.env", effect: "ask" },
  { action: "read", resource: "*.env.*", effect: "ask" },
  { action: "read", resource: "*.env.example", effect: "allow" },
]

async function readAgent(file) {
  const { fields, body } = readFrontMatter(await readFile(file, "utf8"))
  return {
    id: `oneloop:${fields.name || path.basename(file, ".md")}`,
    description: fields.description,
    system: body.trim(),
    steps: Number.parseInt(fields.maxTurns, 10) || undefined,
    tools: String(fields.tools ?? "").split(",").map((tool) => tool.trim()).filter(Boolean),
  }
}

function permissionsFor(tools) {
  const actions = [...new Set(tools.map((tool) => ACTION_OF_TOOL[tool]).filter(Boolean))]
  return [
    { action: "*", resource: "*", effect: "deny" },
    ...actions.map((action) => ({ action, resource: "*", effect: "allow" })),
    ...(actions.includes("read") ? ENV_FILE_RULES : []),
  ]
}

// describeAgent: fills OpenCode's draft of the agent from its file.
function describeAgent(draft, agent) {
  // law-exception: an OpenCode agent transform takes its change by mutating the editor's draft
  Object.assign(draft, { name: agent.id, description: agent.description, system: agent.system, mode: "subagent" })
  if (agent.steps) draft.steps = agent.steps
  draft.permissions.push(...permissionsFor(agent.tools))
}

export async function registerAgents(ctx) {
  const folder = path.join(pluginRoot, "agents")
  const files = (await readdir(folder)).filter((name) => name.endsWith(".md"))
  const agents = await Promise.all(files.map((name) => readAgent(path.join(folder, name))))
  await ctx.agent.transform((editor) => {
    agents.forEach((agent) => editor.update(agent.id, (draft) => describeAgent(draft, agent)))
  })
  return agents.map((agent) => agent.id)
}
