import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { normalizeServer, serversFromList } from "../src/index.js"

const CLI = fileURLToPath(new URL("../bin/mcp-doctor.js", import.meta.url))
const FIXTURE = fileURLToPath(new URL("./fixtures/mini-mcp.js", import.meta.url))

function withServersFile(data, fn) {
  const dir = mkdtempSync(join(tmpdir(), "mcp-doctor-"))
  const file = join(dir, "servers.json")
  writeFileSync(file, JSON.stringify(data, null, 2))
  try {
    return fn(file)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function run(args) {
  return spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8" })
}

test("serversFromList reads a map of name -> entry", () => {
  const list = serversFromList({
    fs: { command: ["npx", "-y", "server-fs"] },
    remote: { url: "https://example.com/mcp" },
    off: { url: "https://off.example/mcp", enabled: false },
  })
  assert.deepEqual(list.map((s) => s.name), ["fs", "remote"])
  assert.equal(list[0].type, "local")
  assert.equal(list[1].type, "remote")
})

test("serversFromList reads an array of named entries", () => {
  const list = serversFromList([
    { name: "a", command: ["node", "a.js"] },
    { name: "b", url: "https://b.example/mcp" },
    { name: "c", url: "https://c.example/mcp", enabled: false },
  ])
  assert.deepEqual(list.map((s) => s.name), ["a", "b"])
})

test("serversFromList unwraps a servers key and names unnamed entries", () => {
  const list = serversFromList({ servers: [{ url: "https://a.example/mcp" }] })
  assert.equal(list.length, 1)
  assert.equal(list[0].name, "server-1")
})

test("a server literally named servers is not mistaken for the wrapper", () => {
  const list = serversFromList({ servers: { command: ["node", "s.js"] } })
  assert.equal(list.length, 1)
  assert.equal(list[0].name, "servers")
  assert.equal(list[0].type, "local")
})

test("normalizeServer accepts command as a string with args", () => {
  const s = normalizeServer("x", { command: "npx", args: ["-y", "server"] })
  assert.deepEqual(s.command, ["npx", "-y", "server"])
})

test("--servers exits 1 when a server is broken", () => {
  withServersFile({ broken: { command: ["definitely-not-a-real-mcp-command-xyz"] } }, (file) => {
    const r = run(["--servers", file, "--json", "--timeout", "5000"])
    assert.equal(r.status, 1, r.stderr)
    const report = JSON.parse(r.stdout)
    assert.equal(report.broken, 1)
    assert.equal(report.results[0].name, "broken")
  })
})

test("--servers exits 0 when every server answers", () => {
  withServersFile({ mini: { command: [process.execPath, FIXTURE] } }, (file) => {
    const r = run(["--servers", file, "--json", "--timeout", "10000"])
    assert.equal(r.status, 0, r.stderr + r.stdout)
    const report = JSON.parse(r.stdout)
    assert.equal(report.total, 1)
    assert.equal(report.healthy, 1)
    assert.equal(report.results[0].tools, 1)
    assert.equal(report.results[0].toolNames[0], "ping")
  })
})

test("--servers with no servers is a usage error", () => {
  withServersFile({}, (file) => {
    const r = run(["--servers", file])
    assert.equal(r.status, 2)
    assert.match(r.stderr, /no MCP servers found/)
  })
})
