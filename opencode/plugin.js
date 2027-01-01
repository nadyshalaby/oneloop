// oneloop for OpenCode 2.x. Every guard stays the bash hook under hooks/: this entry feeds each
// one the JSON Claude Code would send and hands its additionalContext to the model, so the law,
// the pointers, the skills, the helper agent and the notifier match the Claude Code plugin with
// one copy of each rule.
import { readdir, readFile, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { readFrontMatter } from "./front-matter.js"
import { registerAgents } from "./register-agents.js"
import { hookContext, logLine, pluginRoot, runHook } from "./run-hook.js"
import { watchEvents } from "./watch-events.js"

const NAMES_NOTE = "oneloop in OpenCode. The law below was written for Claude Code; here AskUserQuestion is the `question` tool, a `oneloop:<name>` skill or `/oneloop:<name>` command is loaded with the `skill` tool (id `oneloop:<name>`), Edit, Write, Read and Bash are `edit` (or `patch`), `write`, `read` and `shell`, the helper `oneloop:er-reader` is the subagent of that name, sent through the `subagent` tool, the project's map is its CLAUDE.md, else its AGENTS.md, and a guard's pointer arrives at the end of the tool's output."

// lawParts: the system parts every request carries: how the law's Claude Code names map here,
// the law's two parts as SessionStart hands them over, and the loop reminder; `compacted` swaps
// part 2 for the one a compaction gets, with its re-anchor.
async function lawParts(directory) {
  const start = (source) => ({ hook_event_name: "SessionStart", source, session_id: "opencode", cwd: directory })
  const prompt = { hook_event_name: "UserPromptSubmit", cwd: directory }
  const [one, two, twoCompacted, reminder] = await Promise.all([
    hookContext({ script: "session-start.sh", args: ["1"], payload: start("startup"), cwd: directory }),
    hookContext({ script: "session-start.sh", args: ["2"], payload: start("startup"), cwd: directory }),
    hookContext({ script: "session-start.sh", args: ["2"], payload: start("compact"), cwd: directory }),
    hookContext({ script: "loop-reminder.sh", payload: prompt, cwd: directory }),
  ])
  const parts = (texts) => texts.filter(Boolean).map((text) => ({ type: "text", text }))
  return { fresh: parts([NAMES_NOTE, one, two, reminder]), compacted: parts([NAMES_NOTE, one, twoCompacted, reminder]) }
}

// readSkill: skills/<name>/SKILL.md as the skill `oneloop:<name>`, the name Claude Code types.
async function readSkill(name) {
  const file = path.join(pluginRoot, "skills", name, "SKILL.md")
  const { fields, body } = readFrontMatter(await readFile(file, "utf8"))
  return {
    id: `oneloop:${name}`,
    name: `oneloop:${name}`,
    description: fields.description,
    autoinvoke: fields["disable-model-invocation"] !== "true",
    path: file,
    content: body,
  }
}

async function loadSkills() {
  const entries = await readdir(path.join(pluginRoot, "skills"), { withFileTypes: true })
  return Promise.all(entries.filter((entry) => entry.isDirectory()).map((entry) => readSkill(entry.name)))
}

// patchCalls: a `patch` call as one Claude Code call per file it touches: an added file is a
// Write of its + lines, an updated or deleted one an Edit from its - lines to its + lines.
function patchCalls(patchText, directory) {
  const sections = []
  for (const line of String(patchText ?? "").split("\n")) {
    const header = /^\*\*\* (Add|Update|Delete) File: (.+)$/.exec(line)
    const section = sections.at(-1)
    if (header) {
      sections.push({ kind: header[1], file: path.resolve(directory, header[2].trim()), added: [], removed: [] })
    } else if (section && /^[+-]/.test(line)) {
      (line[0] === "+" ? section.added : section.removed).push(line.slice(1))
    }
  }
  return sections.map((section) => section.kind === "Add"
    ? { tool_name: "Write", tool_input: { file_path: section.file, content: section.added.join("\n") } }
    : { tool_name: "Edit", tool_input: { file_path: section.file, old_string: section.removed.join("\n"), new_string: section.added.join("\n") } })
}

// shellCall: a `shell` call as Bash; a `workdir` is the cwd the guards judge it in, as the
// command runs there.
function shellCall(input, directory) {
  const call = { tool_name: "Bash", tool_input: { command: input.command } }
  return typeof input.workdir === "string" ? { ...call, cwd: path.resolve(directory, input.workdir) } : call
}

// claudeCalls: the Claude Code tool calls one OpenCode call stands for.
function claudeCalls(tool, input, directory) {
  const file = typeof input.path === "string" ? path.resolve(directory, input.path) : ""
  if (tool === "edit") return [{ tool_name: "Edit", tool_input: { file_path: file, old_string: input.oldString, new_string: input.newString } }]
  if (tool === "write") return [{ tool_name: "Write", tool_input: { file_path: file, content: input.content } }]
  if (tool === "read") return [{ tool_name: "Read", tool_input: { file_path: file } }]
  if (tool === "shell") return [shellCall(input, directory)]
  if (tool === "patch") return patchCalls(input.patchText, directory)
  return []
}

// guardsOf: the PreToolUse scripts hooks/hooks.json runs for a Claude Code tool.
function guardsOf(toolName) {
  if (toolName === "Read") return ["code-rules.sh"]
  if (toolName === "Bash") return ["commit-check.sh", "shell-write-check.sh", "moments.sh"]
  return ["risk-zone.sh", "scope-check.sh", "code-rules.sh", "edit-guard.sh"]
}

// transcriptLines: one OpenCode message as the Claude Code transcript lines the scope guard reads:
// a user message is a human turn, an assistant message its text blocks; nothing else counts.
function transcriptLines(message) {
  if (message.type === "user") return [{ type: "user", message: { role: "user", content: message.text } }]
  if (message.type !== "assistant") return []
  return message.content
    .filter((part) => part.type === "text")
    .map((part) => ({ type: "assistant", message: { role: "assistant", content: [{ type: "text", text: part.text }] } }))
}

// writeTranscript: this turn of the session (from its last user message on) as a Claude Code
// transcript file, so the scope guard can see whether the scope line and the explanation were printed;
// one file per tool call, so calls running at once never remove each other's.
async function writeTranscript(session, event) {
  const messages = await session.context({ sessionID: event.sessionID })
  const start = messages.findLastIndex((message) => message.type === "user")
  const lines = messages.slice(Math.max(start, 0)).flatMap(transcriptLines)
  const file = path.join(os.tmpdir(), `oneloop-opencode-${event.sessionID}-${event.id}.jsonl`)
  await writeFile(file, lines.map((line) => `${JSON.stringify(line)}\n`).join(""))
  return file
}

function guardContexts(call, payload, directory) {
  return Promise.all(guardsOf(call.tool_name).map((script) => hookContext({ script, payload, cwd: directory })))
}

// pointersFor: every guard's pointer for one OpenCode tool call, joined; empty when none points.
async function pointersFor(event, ctx) {
  const directory = ctx.location.directory
  const calls = claudeCalls(event.tool, event.input ?? {}, directory)
  const isEdit = calls.some((call) => call.tool_name === "Edit" || call.tool_name === "Write")
  const texts = []
  let transcript = ""
  try {
    if (isEdit) transcript = await writeTranscript(ctx.session, event)
  } catch (error) {
    texts.push(`oneloop: the scope guard could not read this session's messages (${error.message}), so it did not check the scope line.`)
  }
  for (const call of calls) {
    const payload = { hook_event_name: "PreToolUse", session_id: event.sessionID, cwd: directory, transcript_path: transcript, ...call }
    texts.push(...(await guardContexts(call, payload, directory)).filter(Boolean))
  }
  if (transcript) await rm(transcript, { force: true })
  return texts.join("\n\n")
}

// runSkillCommand: what typing /oneloop:<name> sends: the typed words with the skill attached, as
// Claude Code loads a skill typed as a command.
function runSkillCommand(session, skillID, invocation) {
  return session.prompt({
    ...invocation.prompt,
    sessionID: invocation.sessionID,
    text: `/${skillID} ${invocation.prompt.text ?? ""}`.trim(),
    skills: [...(invocation.prompt.skills ?? []), { id: skillID }],
    delivery: invocation.delivery,
  })
}

// noteHelperStart: a `subagent` call as SubagentStart, the progress log's line for a helper sent.
function noteHelperStart(event, directory) {
  const input = event.input ?? {}
  const payload = { hook_event_name: "SubagentStart", cwd: directory, agent_type: input.agent, task_description: input.description }
  return runHook({ script: "progress-notify.sh", payload, cwd: directory })
}

// recordEdits: the PostToolUse half of the risk-zone guard, so an edited file is not pointed at again.
async function recordEdits(event, directory) {
  for (const call of claudeCalls(event.tool, event.input ?? {}, directory)) {
    const payload = { ...call, hook_event_name: "PostToolUse", session_id: event.sessionID, cwd: directory }
    await runHook({ script: "risk-zone.sh", payload, cwd: directory })
  }
}

function withPointers(content, text) {
  if (Array.isArray(content)) return [...content, { type: "text", text }]
  return `${content ?? ""}\n\n${text}`
}

export default {
  id: "oneloop",
  async setup(ctx) {
    const directory = ctx.location.directory
    const [law, skills] = await Promise.all([lawParts(directory), loadSkills(), registerAgents(ctx)])
    const pointers = new Map()
    const compacted = new Set()
    const watching = new AbortController()
    watchEvents(ctx, watching.signal)
      .catch((error) => watching.signal.aborted || logLine(directory, `notify | events | stopped (${error.message})`))
    await ctx.skill.transform((editor) => {
      skills.filter((skill) => !editor.get(skill.id)).forEach((skill) => editor.add(skill))
    })
    await ctx.command.transform((editor) => {
      skills.forEach((skill) => editor.add({
        name: skill.id,
        description: skill.description,
        execute: (invocation) => runSkillCommand(ctx.session, skill.id, invocation),
      }))
    })
    // A compaction request runs this hook before its summary is written, so the next request
    // already carries the re-anchor.
    await ctx.session.hook("compaction", (event) => {
      compacted.add(event.sessionID)
    })
    await ctx.session.hook("context", (event) => {
      event.system.push(...(compacted.has(event.sessionID) ? law.compacted : law.fresh)) // law-exception: an OpenCode hook takes its change by mutating the event
    })
    await ctx.tool.hook("execute.before", async (event) => {
      if (event.tool === "subagent") await noteHelperStart(event, directory)
      const text = await pointersFor(event, ctx)
      if (text) pointers.set(event.id, text)
    })
    await ctx.tool.hook("execute.after", async (event) => {
      const text = pointers.get(event.id)
      pointers.delete(event.id)
      if (event.status !== "completed") return
      if (["edit", "write", "patch"].includes(event.tool)) await recordEdits(event, directory)
      if (text) event.result.content = withPointers(event.result.content, text) // law-exception: an OpenCode hook takes its change by mutating the event
    })
    return () => watching.abort()
  },
}
