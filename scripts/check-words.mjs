// The source check. Two rules, both from AGENTS.md:
//
// 1. Pages have no em dashes and no semicolons (content/, outside code).
// 2. No real workshop or person's name appears anywhere in the repo. The list of names is never in the repo: it
//    comes from the DOCS_DENY_NAMES env var (one name per line), or from a file named by DOCS_DENY_NAMES_FILE. CI
//    fills the env var from the repo secret of the same name.
//
//    - No list, locally: says it was skipped and passes.
//    - No list, in CI on a push to main: fails, because the secret is missing.
//    - No list, in CI on a pull request (a fork's PR gets no secrets): says it was skipped and passes.
//
//    A match never prints the name, only the file, the line and the entry's number in the list, because CI logs
//    on a public repo are public.

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const problems = []

// Every file git knows about, plus new files not yet added, minus ignored ones.
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter(Boolean)
  // The lockfile is package names and hashes. The logo is drawing paths.
  .filter((file) => file !== 'pnpm-lock.yaml' && !/\.(png|jpe?g|gif|ico|woff2?|svg)$/i.test(file))

const read = (file) => {
  try {
    return readFileSync(file, 'utf8')
  } catch {
    return null // deleted in the working tree
  }
}

// Rule 1: the words on the pages.
for (const file of files.filter((f) => f.startsWith('content/') && /\.(mdx?|json)$/.test(f))) {
  const text = read(file)
  if (text === null) continue
  let inCode = false
  text.split('\n').forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) inCode = !inCode
    if (inCode) return
    // Inline code is left alone too.
    const prose = line.replace(/`[^`]*`/g, '')
    if (prose.includes('—')) problems.push(`${file}:${i + 1}: an em dash. Use a full stop or a comma.`)
    if (prose.includes(';')) problems.push(`${file}:${i + 1}: a semicolon. Split the sentence in two.`)
  })
}

// Rule 2: the deny list.
function denyList() {
  let raw = process.env.DOCS_DENY_NAMES ?? ''
  const path = process.env.DOCS_DENY_NAMES_FILE
  if (!raw.trim() && path) raw = readFileSync(path, 'utf8')
  return raw
    .split(/\r?\n/)
    .map((name) => name.trim())
    .filter((name) => name && !name.startsWith('#'))
}

const names = denyList()
const inCI = process.env.CI === 'true'
const pushToMain = process.env.GITHUB_EVENT_NAME === 'push' && process.env.GITHUB_REF === 'refs/heads/main'

if (names.length === 0) {
  if (inCI && pushToMain) {
    problems.push('The deny list is empty. Add the repo secret DOCS_DENY_NAMES (one name per line).')
  } else {
    console.log('Deny-list check skipped: no list (DOCS_DENY_NAMES or DOCS_DENY_NAMES_FILE).')
  }
} else {
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const patterns = names.map((name) => new RegExp(`(^|[^\\p{L}\\p{N}])${escape(name).replace(/\s+/g, '\\s+')}($|[^\\p{L}\\p{N}])`, 'iu'))
  for (const file of files) {
    const text = read(file)
    if (text === null) continue
    text.split('\n').forEach((line, i) => {
      patterns.forEach((pattern, n) => {
        if (pattern.test(line)) problems.push(`${file}:${i + 1}: matches deny-list entry ${n + 1}. Use a made-up name.`)
      })
    })
  }
  console.log(`Deny-list check: ${names.length} names over ${files.length} files.`)
}

if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'}.`)
  process.exit(1)
}
console.log('Words check passed.')
