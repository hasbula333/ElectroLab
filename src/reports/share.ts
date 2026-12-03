const payloadLimit = 12_000
const validCalculatorId = /^[a-z\d][a-z\d-]{0,79}$/i

export interface SharedCalculation {
  calculatorId: string
  input: Record<string, unknown>
}

export function createShareUrl(calculatorId: string, input: unknown): string {
  if (!validCalculatorId.test(calculatorId) || !isRecord(input)) {
    throw new Error('Параметры расчёта нельзя сохранить в ссылке.')
  }

  const url = new URL(window.location.href)
  const route = calculatorId === 'cable' ? '#/cable' : `#/calculator/${calculatorId}`
  const parameters = new URLSearchParams({ calc: JSON.stringify({ version: 1, calculatorId, input }) })
  if (parameters.toString().length > payloadLimit) {
    throw new Error('Расчёт слишком большой для ссылки. Используйте PDF или CSV.')
  }
  url.search = ''
  url.hash = `${route}?${parameters}`
  return url.href
}

function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input)
}

export function readShareUrl(hash = window.location.hash): SharedCalculation | null {
  const queryStart = hash.indexOf('?')
  if (queryStart < 0 || hash.length - queryStart > payloadLimit + 1) return null

  const values = new URLSearchParams(hash.slice(queryStart + 1)).getAll('calc')
  const [payload] = values
  if (values.length !== 1 || !payload) return null
  try {
    const data: unknown = JSON.parse(payload)
    if (!isRecord(data) || data.version !== 1 || typeof data.calculatorId !== 'string' ||
      !validCalculatorId.test(data.calculatorId) || !isRecord(data.input)) return null
    return { calculatorId: data.calculatorId, input: data.input }
  } catch {
    return null
  }
}
