import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { checkName, writeSource } from './generate.ts'

type ObjectMap = Record<string, unknown>
type Field = { key: string; required: boolean; model: Model }
type ScalarValue = string | number | boolean
type Scalar = {
  kind: 'string' | 'integer' | 'number' | 'boolean'
  type: 'string' | 'number' | 'boolean'
  allowed: ScalarValue[]
  minimum: number | null
  maximum: number | null
}
type Model =
  | Scalar
  | { kind: 'array'; type: string; item: Model }
  | { kind: 'object'; type: string; fields: Field[]; closed: boolean }

function object(value: unknown): ObjectMap {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected an OpenAPI object')
  return value as ObjectMap
}
function items(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new TypeError('Expected an OpenAPI array')
  return value
}

function identifier(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(value)
    || /^(?:constructor|prototype|__proto__|then|default|class|new|var|let|const|function|return|export|import|delete|in|void|await|async|this|enum|interface|extends|switch|case|throw|catch|break|continue|if|else|do|for|of|while|try|finally|true|false|null|typeof|instanceof|yield|super|static|with|debugger|public|private|protected|implements|package|eval|arguments|Error|Promise|encodeURIComponent)$/.test(value)) {
    throw new TypeError('Missing or unsafe identifier in API schema')
  }
  return value
}
function jsonSchema(value: unknown): unknown {
  return object(object(object(value).content)['application/json']).schema
}
function numericLiteral(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)
    || (Number.isInteger(value) && !Number.isSafeInteger(value))) {
    throw new TypeError('Expected a finite numeric schema literal within safe precision')
  }
  return value
}

function scalar(node: ObjectMap): Scalar {
  const kind = node.type
  if (kind !== 'integer' && kind !== 'number' && kind !== 'boolean' && kind !== 'string') throw new TypeError('Expected a scalar type')
  const type = kind === 'integer' ? 'number' : kind
  const minimum = 'minimum' in node ? numericLiteral(node.minimum) : null
  const maximum = 'maximum' in node ? numericLiteral(node.maximum) : null
  if (type !== 'number' && (minimum !== null || maximum !== null)) throw new Error('Numeric bounds require a numeric type')
  if (minimum !== null && maximum !== null
    && (minimum > maximum || (kind === 'integer' && Math.ceil(minimum) > Math.floor(maximum)))) {
    throw new Error('Empty numeric range')
  }
  const allowed: ScalarValue[] = []
  if ('enum' in node) {
    const values = items(node.enum)
    if (!values.length || new Set(values).size !== values.length) throw new Error('Expected nonempty enum with distinct values')
    for (const value of values) {
      if (typeof value === 'number' && type === 'number') {
        numericLiteral(value)
        if ((kind === 'integer' && !Number.isInteger(value))
          || (minimum !== null && value < minimum) || (maximum !== null && value > maximum)) {
          throw new Error('Enum value outside numeric domain')
        }
        allowed.push(value)
      } else if ((typeof value === 'string' && type === 'string') || (typeof value === 'boolean' && type === 'boolean')) {
        allowed.push(value)
      } else throw new Error('Enum value does not match scalar type')
    }
  }
  return { kind, type, allowed, minimum, maximum }
}

// 参数、请求体、响应使用相同模型。错误定位到字段路径，不拼接实际值。
function modelChecks(result: Model, operation: string, root: 'params' | 'body' | 'data'): string[] {
  const lines: string[] = []
  const error = root === 'data' ? 'Invalid response at ' + operation : 'Invalid request at ' + operation + '.' + root
  let index = 0
  function visit(model: Model, value: string, path: string, indent: string): void {
    const fail = "throw new Error('" + error + path + "')"
    if (model.kind === 'array') {
      const item = root + 'Item' + index++
      lines.push(indent + 'if (!Array.isArray(' + value + ')) ' + fail,
        indent + 'for (const ' + item + ' of ' + value + ') {')
      visit(model.item, item, path + '[]', indent + '  ')
      lines.push(indent + '}')
      return
    }
    if (model.kind === 'object') {
      const keys = root + 'Keys' + (path === '' ? '' : index++)
      lines.push(indent + 'if (' + value + " === null || typeof " + value + " !== 'object' || Array.isArray(" + value + ')) ' + fail,
        indent + 'const ' + keys + ' = Object.keys(' + value + ')')
      if (model.closed) {
        const allowed = model.fields.map(field => "'" + field.key + "'").join(', ')
        lines.push(indent + 'for (const key of ' + keys + ') {',
          indent + '  if (![' + allowed + '].includes(key)) ' + fail, indent + '}')
      }
      for (const field of model.fields) {
        const present = keys + ".includes('" + field.key + "')"
        const fieldPath = path + '.' + field.key
        if (field.required) {
          lines.push(indent + 'if (!' + present + ") throw new Error('" + error + fieldPath + "')")
          visit(field.model, value + '.' + field.key, fieldPath, indent)
        } else {
          lines.push(indent + 'if (' + present + ') {')
          visit(field.model, value + '.' + field.key, fieldPath, indent + '  ')
          lines.push(indent + '}')
        }
      }
      return
    }
    let invalid = 'typeof ' + value + " !== '" + model.type + "'"
    if (model.kind === 'integer') invalid += ' || !Number.isInteger(' + value + ')'
    if (model.kind === 'number') invalid += ' || !Number.isFinite(' + value + ')'
    if (model.minimum !== null) invalid += ' || ' + value + ' < ' + model.minimum
    if (model.maximum !== null) invalid += ' || ' + value + ' > ' + model.maximum
    if (model.allowed.length) invalid += ' || !' + JSON.stringify(model.allowed) + '.includes(' + value + ')'
    lines.push(indent + 'if (' + invalid + ') ' + fail)
  }
  visit(result, root, '', '  ')
  return lines
}

// 只读本地 JSON。拒绝不能可靠转换的联合类型、循环引用和自定义序列化。
export function generateApi(input: unknown): string {
  const doc = object(input)
  const swagger = doc.swagger === '2.0'
  if (!swagger && (typeof doc.openapi !== 'string' || !/^3\.[01]\.\d+$/.test(doc.openapi))) throw new Error('Expected Swagger 2.0 or OpenAPI 3.0/3.1')
  const openapi31 = typeof doc.openapi === 'string' && doc.openapi.startsWith('3.1.')
  const output = ["import type { UnInstance } from '@uni-helper/uni-network'"]
  const symbols = new Set(['UnInstance', 'Array', 'Number', 'Object'])
  function reserve(name: string): void {
    if (symbols.has(name)) throw new Error('Duplicate generated symbol: ' + name)
    symbols.add(name)
  }
  function model(name: string, schema: unknown, depth = 0): Model {
    if (depth > 24) throw new Error('Recursive or excessively nested schema')
    const node = object(schema)
    if (node.nullable || node.oneOf || node.anyOf || node.allOf || node.additionalProperties) throw new Error('Unsupported schema composition')
    // 3.1 的排他边界可以是 0，不能按真假判断后静默跳过。
    for (const key of ['exclusiveMinimum', 'exclusiveMaximum']) {
      if (key in node && (openapi31 || node[key] !== false)) throw new Error('Exclusive bounds are unsupported')
    }
    if (('enum' in node || 'minimum' in node || 'maximum' in node)
      && ('$ref' in node || node.type === 'array' || node.type === 'object' || 'properties' in node)) {
      throw new Error('Declare enum and bounds directly on scalar schemas')
    }
    if ('$ref' in node) {
      const prefix = swagger ? '#/definitions/' : '#/components/schemas/'
      if (typeof node.$ref !== 'string' || !node.$ref.startsWith(prefix)) throw new Error('Local schema reference required')
      const ref = identifier(node.$ref.slice(prefix.length))
      const definitions = object(swagger ? doc.definitions : object(doc.components).schemas)
      if (!Object.hasOwn(definitions, ref)) throw new Error('Unresolved schema reference')
      return model(name, definitions[ref], depth + 1)
    }
    if (node.type === 'array') {
      const item = model(name + 'Item', node.items, depth + 1)
      return { kind: 'array', type: item.type + '[]', item }
    }
    if (node.type !== 'object' && !node.properties) return scalar(node)
    if (node.type != null && node.type !== 'object') throw new Error('Expected an object schema')
    reserve(name)
    const properties = object(node.properties)
    const required = items(node.required ?? [])
    if (required.some(key => typeof key !== 'string' || !Object.hasOwn(properties, key))) {
      throw new Error('Unknown required field in ' + name)
    }
    const fields = Object.entries(properties).map(([key, prop]) => ({
      key: identifier(key), required: required.includes(key), model: model(name + '_' + key, prop, depth + 1),
    }))
    if (!fields.length) throw new Error('Empty object schema')
    const declarations = fields.map(field => '  ' + field.key + (field.required ? ': ' : '?: ') + field.model.type)
    output.push('export type ' + name + ' = {\n' + declarations.join('\n') + '\n}')
    return { kind: 'object', type: name, fields, closed: node.additionalProperties === false }
  }
  for (const [path, entry] of Object.entries(object(doc.paths))) {
    if (!/^\/[a-zA-Z0-9_{}./-]+$/.test(path) || path.includes('//') || path.split('/').some(p => p === '..' || p === '.')) throw new Error('Unsafe API path')
    const group = object(entry)
    for (const [method, value] of Object.entries(group)) {
      if (['parameters', 'description', 'summary'].includes(method)) continue
      if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) throw new Error('Unsupported HTTP operation')
      const operation = object(value)
      const id = identifier(operation.operationId)
      reserve(id)
      const name = id.charAt(0).toUpperCase() + id.slice(1)
      const fields = new Map<string, unknown>()
      const parts: string[] = []
      const required: string[] = []
      let body: unknown = operation.requestBody ? jsonSchema(operation.requestBody) : null
      let url = "'" + path + "'"
      for (const param of [...items(group.parameters ?? []), ...items(operation.parameters ?? [])]) {
        const p = object(param)
        if (p.in === 'body' && swagger && body === null) {
          body = p.schema
          continue
        }
        const key = identifier(p.name)
        if (fields.has(key) || p.style || p.allowReserved || p.explode != null) throw new Error('Ambiguous or custom parameters')
        const schema = swagger ? p : object(p.schema)
        if (p.required === true) required.push(key)
        fields.set(key, schema)
        if (p.in === 'path') {
          const slot = '{' + key + '}'
          if (!url.includes(slot) || p.required !== true) throw new Error('Missing required path parameter')
          url = url.replaceAll(slot, "' + encodeURIComponent(params." + key + ".toString()) + '")
        } else if (p.in === 'query') {
          const statement = "query.push('" + key + "=' + encodeURIComponent(params." + key + '.toString()))'
          // 可选查询只发送已经过校验的自有字段。
          parts.push(p.required === true ? statement : "if (paramsKeys.includes('" + key + "') && params." + key + ' != null) ' + statement)
        } else throw new Error('Only path, query and JSON body parameters supported')
      }
      if (/[{}]/.test(url)) throw new Error('Unresolved API path')
      if (body != null && method === 'get') throw new Error('GET body is unsupported')
      const args = ['client: UnInstance']
      const requestChecks: string[] = []
      if (fields.size) {
        const params = model(name + 'Params', { type: 'object', properties: Object.fromEntries(fields), required })
        if (params.kind !== 'object' || params.fields.some(field => field.model.kind === 'object' || field.model.kind === 'array')) {
          throw new Error('Expected scalar path and query parameters')
        }
        args.push('params: ' + params.type)
        requestChecks.push(...modelChecks(params, id, 'params'))
      }
      const bodyModel = body == null ? null : model(name + 'Body', body)
      if (bodyModel != null) {
        args.push('body: ' + bodyModel.type)
        requestChecks.push(...modelChecks(bodyModel, id, 'body'))
      }
      const success = Object.entries(object(operation.responses)).filter(([code]) => /^2\d\d$/.test(code))
      if (success.length !== 1 || !success[0]) throw new Error('Expected one explicit JSON success response')
      const response = success[0][1]
      const result = model(name + 'Result', swagger ? object(response).schema : jsonSchema(response))
      const lines = ['export async function ' + id + '(' + args.join(', ') + '): Promise<' + result.type + '> {', ...requestChecks]
      if (parts.length) lines.push('  const query: string[] = []', ...parts.map(p => '  ' + p))
      const suffix = parts.length ? " + (query.length > 0 ? '?' + query.join('&') : '')" : ''
      const types = bodyModel == null ? result.type : result.type + ', ' + bodyModel.type
      lines.push('  const response = await client.request<' + types + '>({',
        '    url: ' + url.replace(/ \+ ''$/, '') + suffix + ',',
        "    method: '" + method.toUpperCase() + "',")
      if (body != null) lines.push('    data: body,')
      lines.push('  })', '  const data = response.data', "  if (data == null) throw new Error('Missing response data')",
        ...modelChecks(result, id, 'data'), '  return data', '}')
      output.push(lines.join('\n'))
    }
  }
  if (output.length === 1) throw new Error('No operations')
  return output.join('\n\n') + '\n'
}

if (import.meta.main) {
  const [file, name, ...extra] = process.argv.slice(2)
  if (!file || !name || extra.length) throw new Error('Usage: npm run api:generate -- schema.json module-name')
  checkName(name)
  const input: unknown = JSON.parse(readFileSync(file, 'utf8'))
  writeSource(fileURLToPath(new URL('../', import.meta.url)), 'api/' + name + '.ts', generateApi(input))
}
