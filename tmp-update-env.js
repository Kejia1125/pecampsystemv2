const fs = require("fs")
const crypto = require("crypto")

const file = ".env.local"
const lines = fs.readFileSync(file, "utf8").split(/\r?\n/)
const updates = {
  AUTH_SECRET: crypto.randomBytes(48).toString("hex"),
}

if (process.argv[2]) {
  updates.APP_URL = process.argv[2]
}

const seen = new Set()
const next = lines.map((line) => {
  const match = line.match(/^([A-Z0-9_]+)=/)
  if (!match) return line
  const key = match[1]
  if (!(key in updates)) return line
  seen.add(key)
  return `${key}=${updates[key]}`
})

for (const [key, value] of Object.entries(updates)) {
  if (!seen.has(key)) next.push(`${key}=${value}`)
}

fs.writeFileSync(file, next.filter((line, index, arr) => !(line === "" && index === arr.length - 1)).join("\n") + "\n")
console.log(JSON.stringify({
  updated: Object.keys(updates),
  appUrlSet: Boolean(updates.APP_URL),
  authSecretRotated: true,
}))
