// watchEvents: OpenCode's session events as the Claude Code events hooks/progress-notify.sh logs and
// notifies on, so a turn's end, a wait on the user, a failed run and a helper's return reach the
// desktop and the progress log in OpenCode too: a run that ends is Stop (SubagentStop when its
// session is a subagent's), a run that fails StopFailure, a permission prompt or a question form
// Notification. Runs until the signal aborts; an event it cannot turn into a hook input is
// logged, and the watch goes on.
import { logLine, runHook } from "./run-hook.js"

const EVENT_TYPES = [
  "session.execution.succeeded",
  "session.execution.failed",
  "permission.asked",
  "form.created",
]

// lastAssistantText: the text blocks of the last assistant message among a session's messages.
function lastAssistantText(messages) {
  const last = messages.findLast((message) => message.type === "assistant")
  return (last?.content ?? []).filter((part) => part.type === "text").map((part) => part.text).join("\n")
}

async function finishedRun(ctx, sessionID) {
  const [session, messages] = await Promise.all([ctx.session.get({ sessionID }), ctx.session.context({ sessionID })])
  const lastMessage = lastAssistantText(messages)
  if (session.parentID) return { hook_event_name: "SubagentStop", agent_type: session.agent ?? "subagent", last_assistant_message: lastMessage }
  return { hook_event_name: "Stop", last_assistant_message: lastMessage }
}

// claudeEvent: the Claude Code hook input one OpenCode event stands for.
async function claudeEvent(ctx, event) {
  const fields = event.data
  if (event.type === "session.execution.succeeded") return finishedRun(ctx, fields.sessionID)
  if (event.type === "session.execution.failed") return { hook_event_name: "StopFailure", error_type: fields.error?.type, error_message: fields.error?.message }
  if (event.type === "permission.asked") {
    return { hook_event_name: "Notification", notification_type: "permission_prompt", message: fields.message ?? `${fields.action} ${fields.resources.join(" ")}` }
  }
  return { hook_event_name: "Notification", notification_type: "elicitation_dialog", message: fields.form.title }
}

async function notifyOf(ctx, event) {
  const directory = ctx.location.directory
  try {
    const payload = { ...(await claudeEvent(ctx, event)), cwd: directory }
    await runHook({ script: "progress-notify.sh", payload, cwd: directory })
  } catch (error) {
    await logLine(directory, `notify | ${event.type} | not read (${error.message})`)
  }
}

export async function watchEvents(ctx, signal) {
  for await (const event of ctx.event.subscribe({ types: EVENT_TYPES, signal })) await notifyOf(ctx, event)
}
