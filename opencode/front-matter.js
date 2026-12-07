// readFrontMatter: the top-level fields of a markdown file's YAML header and the body below it, as
// skills/<name>/SKILL.md and agents/<name>.md carry them.

function unquote(value) {
  const quoted = /^(["'])([\s\S]*)\1$/.exec(value)
  if (!quoted) return value
  return quoted[1] === "'" ? quoted[2].replaceAll("''", "'") : quoted[2]
}

// headerFields: the top-level `key: value` lines of a YAML header; a folded `>-` block's lines
// are joined with spaces.
function headerFields(header) {
  const fields = {}
  let blockKey = ""
  for (const line of header.split("\n")) {
    const field = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line)
    if (field) {
      blockKey = /^[>|][-+]?$/.test(field[2]) ? field[1] : ""
      fields[field[1]] = blockKey ? "" : unquote(field[2])
    } else if (blockKey) {
      fields[blockKey] = `${fields[blockKey]} ${line.trim()}`.trim()
    }
  }
  return fields
}

export function readFrontMatter(markdown) {
  const parts = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(markdown)
  return parts ? { fields: headerFields(parts[1]), body: parts[2] } : { fields: {}, body: markdown }
}
