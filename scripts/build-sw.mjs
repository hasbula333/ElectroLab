import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, relative, sep } from 'node:path'

const dist = resolve(process.argv[2] ?? 'dist')
const templatePath = new URL('../src/pwa/sw.template.js', import.meta.url)
const template = await readFile(templatePath, 'utf8')

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const paths = await Promise.all(entries.map((entry) => {
    const absolute = resolve(directory, entry.name)
    return entry.isDirectory() ? listFiles(absolute) : [absolute]
  }))
  return paths.flat()
}

const assets = (await listFiles(dist))
  .map((path) => ({ path, name: relative(dist, path).split(sep).join('/') }))
  .filter(({ name }) => name !== 'sw.js' && !name.endsWith('.map'))
  .sort((left, right) => left.name.localeCompare(right.name, 'en'))

if (!assets.some(({ name }) => name === 'index.html')) {
  throw new Error(`No index.html in ${dist}. Run the production build first.`)
}

const hash = createHash('sha256').update(template)
const integrity = []
for (const { path, name } of assets) {
  const digest = createHash('sha256').update(await readFile(path)).digest('base64')
  hash.update(JSON.stringify([name, digest]))
  integrity.push(`sha256-${digest}`)
}

const urls = assets.map(({ name }) => name.split('/').map(encodeURIComponent).join('/'))
const version = hash.digest('hex').slice(0, 20)
const source = template
  .replace('self.__ELECTROLAB_FILES__', JSON.stringify(urls))
  .replace('self.__ELECTROLAB_INTEGRITY__', JSON.stringify(integrity))
  .replace('self.__ELECTROLAB_VERSION__', JSON.stringify(version))

await writeFile(resolve(dist, 'sw.js'), source)
console.log(`Offline cache ${version}: ${assets.length} production assets`)
