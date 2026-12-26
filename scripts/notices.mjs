/** Writes public/licenses.txt: the license of everything that ships inside the app. */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n').trim()
const line = '='.repeat(72)
const sections = []
const seen = new Set()

function add(name) {
  const folder = `node_modules/${name}`
  if (seen.has(name) || !existsSync(`${folder}/package.json`)) return
  seen.add(name)
  const pkg = JSON.parse(read(`${folder}/package.json`))
  const file = readdirSync(folder).find((f) => /^licen[sc]e/i.test(f))
  if (!file) throw new Error(`${name} has no license file`)
  sections.push(`${name} ${pkg.version} (${pkg.license})\n\n${read(`${folder}/${file}`)}`)
  Object.keys(pkg.dependencies ?? {}).forEach(add)
}

Object.keys(JSON.parse(read('package.json')).dependencies).forEach(add)
add('tailwindcss') // its base styles end up in the CSS
sections.sort()
sections.push(`easycard-mcp (MIT), reference for the query flow\n\n${read('scripts/easycard-mcp.LICENSE')}`)
// These come from Gradle. TypeScript is only the source of the license text.
sections.push(`AndroidX, Kotlin, kotlinx.coroutines, JSpecify, Guava ListenableFuture and Apache Cordova Android (Apache-2.0)

Copyright The Android Open Source Project
Copyright JetBrains s.r.o. and Kotlin Programming Language contributors
Copyright The JSpecify Authors
Copyright The Guava Authors
Copyright The Apache Software Foundation

${read('node_modules/typescript/LICENSE')}`)

const text = `第三方軟體與字型授權\nThird-party software and fonts\n\n${sections.map((s) => `${line}\n${s}\n`).join('\n')}`
writeFileSync('public/licenses.txt', text)
console.log(`public/licenses.txt: ${sections.length} entries`)
