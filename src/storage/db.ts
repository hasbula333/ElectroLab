import type { Project } from '../projects/model'

export interface HistoryEntry {
  id: string
  createdAt: string
  calculatorId: string
  title: string
  input: unknown
  summary: string
  snapshot?: { version: string; dataVersion: string; result: unknown }
}

type StoreName = 'history' | 'favorites' | 'projects'

let connection: Promise<IDBDatabase> | undefined

function openDatabase(): Promise<IDBDatabase> {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open('electrolab', 1)

      request.onupgradeneeded = () => {
        const db = request.result
        db.createObjectStore('history', { keyPath: 'id' })
        db.createObjectStore('favorites', { keyPath: 'id' })
        db.createObjectStore('projects', { keyPath: 'id' })
      }

      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => {
          db.close()
          connection = undefined
        }
        resolve(db)
      }

      request.onerror = () => reject(request.error)
    })
    connection.catch(() => {
      connection = undefined
    })
  }
  return connection
}

async function operation<T>(
  name: StoreName,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(name, mode)
    const request = action(transaction.objectStore(name))
    transaction.oncomplete = () => resolve(request.result)
    transaction.onabort = () => reject(transaction.error ?? new Error('Операция с хранилищем прервана'))
  })
}

export async function listHistory(): Promise<HistoryEntry[]> {
  const entries: HistoryEntry[] = await operation('history', 'readonly', (store) => store.getAll())
  return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function saveHistory(entry: Omit<HistoryEntry, 'id' | 'createdAt'>): Promise<HistoryEntry> {
  const record = { ...entry, id: crypto.randomUUID(), createdAt: new Date().toISOString() }
  await operation('history', 'readwrite', (store) => store.add(record))
  return record
}

export async function removeHistory(id: string): Promise<void> {
  await operation('history', 'readwrite', (store) => store.delete(id))
}

export async function listFavorites(): Promise<string[]> {
  const keys = await operation('favorites', 'readonly', (store) => store.getAllKeys())
  return keys.map(String)
}

export async function setFavorite(calculatorId: string, enabled: boolean): Promise<void> {
  if (enabled) {
    await operation('favorites', 'readwrite', (store) => store.put({ id: calculatorId }))
  } else {
    await operation('favorites', 'readwrite', (store) => store.delete(calculatorId))
  }
}

export async function listProjects(): Promise<Project[]> {
  const projects: Project[] = await operation('projects', 'readonly', (store) => store.getAll())
  return projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function saveProject(project: Project): Promise<void> {
  await operation('projects', 'readwrite', (store) => store.put(project))
}

export async function removeProject(id: string): Promise<void> {
  await operation('projects', 'readwrite', (store) => store.delete(id))
}
