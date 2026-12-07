// Drives opencode/plugin.js the way OpenCode 2.x calls a plugin, for tests/opencode.test.sh:
// a stand-in context records the skills, the commands, the agents, the system parts and the tool
// hooks; each tool call it is given runs through execute.before and execute.after, with the
// session's messages that call names; then the events it is given go through the plugin's event
// subscription, filtered by the types it asks for (each event's session answers session.get and
// session.context from the file), one session is compacted through the compaction hook, the typed
// command /oneloop:audit runs once, and the system parts are read again for a fresh session and
// for the compacted one. Prints one JSON object.
// Run: node tests/opencode-driver.mjs <plugin.js> <project dir> <script.json>
// script.json: { calls: [{ tool, input, messages? }], events: [{ type, data }],
//   sessions: { <id>: { parentID?, agent?, messages } }, compactedSession: <id> }
import { readFile } from "node:fs/promises"

const [pluginPath, directory, scriptPath] = process.argv.slice(2)
const script = JSON.parse(await readFile(scriptPath, "utf8"))
const plugin = (await import(pluginPath)).default
const hooks = {}
const skills = []
const commands = []
const prompts = []
const agents = new Map()
let messages = []
let startEvents
const eventsStarted = new Promise((resolve) => { startEvents = resolve })
let eventsDrained
const eventsDone = new Promise((resolve) => { eventsDrained = resolve })

// events: the script's events of the types asked for, once the tool calls are done; the pull
// after the last one means the plugin finished handling it.
async function* events(types) {
  await eventsStarted
  yield* script.events.filter((event) => types.includes(event.type))
  eventsDrained()
}

// agentEditor: OpenCode's agent editor: update makes a draft with OpenCode's default rules.
const agentEditor = {
  update: (id, fill) => {
    const draft = agents.get(id) ?? { id, mode: "primary", hidden: false, permissions: [{ action: "*", resource: "*", effect: "allow" }] }
    agents.set(id, draft)
    fill(draft)
  },
}

const cleanup = await plugin.setup({
  location: { directory },
  skill: { transform: async (edit) => edit({ get: () => undefined, add: (skill) => skills.push(skill) }) },
  command: { transform: async (edit) => edit({ add: (command) => commands.push(command) }) },
  agent: { transform: async (edit) => edit(agentEditor) },
  event: { subscribe: ({ types }) => events(types) },
  session: {
    hook: async (name, run) => { hooks[`session.${name}`] = run },
    context: async ({ sessionID }) => script.sessions?.[sessionID]?.messages ?? messages,
    get: async ({ sessionID }) => ({ id: sessionID, ...script.sessions?.[sessionID] }),
    prompt: async (input) => { prompts.push(input) },
  },
  tool: { hook: async (name, run) => { hooks[`tool.${name}`] = run } },
})

async function systemFor(sessionID) {
  const request = { sessionID, system: [] }
  await hooks["session.context"](request)
  return request.system.map((part) => part.text)
}

const system = await systemFor("ses_fresh")
const outputs = []
const sessionID = `ses_test_${process.pid}`
for (const call of script.calls) {
  messages = call.messages ?? []
  const event = { id: `call_${outputs.length}`, sessionID, tool: call.tool, input: call.input }
  await hooks["tool.execute.before"](event)
  const done = { ...event, status: "completed", result: { content: "Edited." } }
  await hooks["tool.execute.after"](done)
  outputs.push(done.result.content)
}
startEvents()
await eventsDone
await cleanup()
await hooks["session.compaction"]({ sessionID: script.compactedSession, system: [], messages: [] })

await commands.find((command) => command.name === "oneloop:audit")
  .execute({ sessionID, prompt: { text: "src/" }, delivery: "steer" })

process.stdout.write(JSON.stringify({
  skills: skills.map((skill) => ({ id: skill.id, name: skill.name, hasDescription: Boolean(skill.description), path: skill.path })),
  commands: commands.map((command) => ({ name: command.name, hasDescription: Boolean(command.description) })),
  agents: [...agents.values()],
  prompt: prompts[0],
  system,
  systemAfterCompaction: await systemFor(script.compactedSession),
  systemOfOtherSession: await systemFor("ses_other"),
  outputs,
}))
