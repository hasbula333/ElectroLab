import { execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const script = fileURLToPath(new URL('../../scripts/build-sw.mjs', import.meta.url))

it('создаёт воспроизводимый список офлайн-файлов с относительными URL', async () => {
  const dist = await mkdtemp(join(tmpdir(), 'electrolab-sw-'))
  try {
    await mkdir(join(dist, 'assets'))
    await writeFile(join(dist, 'index.html'), '<h1>ЭлектроLab</h1>')
    await writeFile(join(dist, 'assets', 'данные + 1.js'), 'export default 1')
    await writeFile(join(dist, 'assets', 'debug.js.map'), '{}')

    const generate = async () => {
      execFileSync(process.execPath, [script, dist])
      return readFile(join(dist, 'sw.js'), 'utf8')
    }

    const initial = await generate()
    expect(initial).toContain('"assets/%D0%B4%D0%B0%D0%BD%D0%BD%D1%8B%D0%B5%20%2B%201.js","index.html"')
    expect(initial).toContain('const INTEGRITY = ["sha256-8u1lDxXyJPoINtJvq7gfDiGeHjUV1BZABABzsiL/y/0="')
    expect(initial).not.toContain('debug.js.map')
    expect(await generate()).toBe(initial)

    await writeFile(join(dist, 'assets', 'данные + 1.js'), 'export default 2')
    const updated = await generate()
    expect(updated).not.toBe(initial)
    expect(updated).not.toContain('sha256-8u1lDxXyJPoINtJvq7gfDiGeHjUV1BZABABzsiL/y/0=')
    expect(updated).toContain(initial.split('\n')[0])
  } finally {
    await rm(dist, { recursive: true, force: true })
  }
})
