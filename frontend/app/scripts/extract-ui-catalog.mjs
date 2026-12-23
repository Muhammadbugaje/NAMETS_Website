#!/usr/bin/env node
/**
 * Extract every human-readable UI string from the SPA source into a stable
 * catalogue consumed by the server-side daily Gemini translation pipeline.
 *
 * Output: core/data/ui_catalog.json
 *   { version, count, hash, strings: [...] }
 *
 * The catalogue is deterministic: strings are deduplicated, HTML entities are
 * decoded (so extracted keys match what React renders in the DOM) and sorted.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const here = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.resolve(here, '..')
const srcRoot = path.join(appRoot, 'src')
const outFile = path.resolve(appRoot, '..', '..', 'core', 'data', 'ui_catalog.json')

const files = []
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (/\.(tsx?|jsx?)$/.test(entry.name) && !/\.d\.ts$/.test(entry.name) && entry.name !== 'i18n.tsx') {
      files.push(full)
    }
  }
}
walk(srcRoot)

function clean(text) { return text.replace(/\s+/g, ' ').trim() }

const NAMED_ENTITIES = {
  amp: '&', apos: "'", quot: '"', lt: '<', gt: '>', nbsp: ' ',
  middot: '·', hellip: '…', mdash: '—', ndash: '–', lsquo: '‘',
  rsquo: '’', ldquo: '“', rdquo: '”', bull: '•', copy: '©', reg: '®',
  trade: '™', times: '×', divide: '÷', deg: '°', laquo: '«', raquo: '»',
}
function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body) => {
    const key = body.toLowerCase()
    if (key.startsWith('#x')) {
      const n = parseInt(key.slice(2), 16)
      return Number.isFinite(n) ? String.fromCodePoint(n) : match
    }
    if (key.startsWith('#')) {
      const n = parseInt(key.slice(1), 10)
      return Number.isFinite(n) ? String.fromCodePoint(n) : match
    }
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, key) ? NAMED_ENTITIES[key] : match
  })
}

const ATTR_SKIP = /^(className|class|classNames|href|to|src|srcSet|id|key|type|name|role|htmlFor|target|rel|method|action|autoComplete|inputMode|pattern|viewBox|d|fill|stroke|style|data-.*|aria-controls|aria-labelledby|aria-describedby|aria-expanded|aria-selected|aria-pressed|aria-hidden|aria-haspopup|aria-live|aria-current|aria-modal|aria-valuemin|aria-valuemax|aria-valuenow|aria-valuetext|aria-orientation|xmlns|xmlns:xlink|focusable|preserveAspectRatio|cx|cy|r|x|y|x1|x2|y1|y2|points|transform|opacity|strokeWidth|strokeLinecap|strokeLinejoin|clipPath|gradientUnits|offset|stopColor|stopOpacity|fontSize|fontWeight|textAnchor|dominantBaseline|letterSpacing|layoutId|initial|animate|exit|transition|whileHover|whileTap|variants|orientation|side|align|variant|size|tone|color|icon|width|height|fillRule|clipRule|tabIndex|spellCheck|autoFocus|min|max|step|minLength|maxLength|rows|cols|lang|dir|download|loading|decoding|crossOrigin|referrerPolicy|sizes|version|baseProfile|vectorEffect|strokeMiterlimit|strokeDasharray|strokeDashoffset|textDecoration|fontFamily|fontStyle|textTransform|whiteSpace|wordBreak|overflowWrap|zIndex|flex|grid|gap|padding|margin|border|display|position|top|left|right|bottom|boxShadow|borderRadius|background|backgroundImage|backgroundSize|backgroundPosition|aspectRatio|objectFit|objectPosition|lineHeight|maxWidth|minWidth|maxHeight|minHeight|gridTemplateColumns|gridTemplateRows|justifyContent|alignItems|justifyItems|alignContent|flexDirection|flexWrap|flexGrow|flexShrink|flexBasis|overflow|overflowX|overflowY|textAlign|textOverflow|verticalAlign|visibility|pointerEvents|cursor|userSelect|outline|outlineOffset|outlineStyle|outlineColor|outlineWidth|transitionProperty|transitionDuration|transitionTimingFunction|transitionDelay|animation|animationName|animationDuration|animationTimingFunction|animationDelay|animationIterationCount|animationDirection|animationFillMode|animationPlayState|transformOrigin|perspective|backfaceVisibility|willChange|filter|backdropFilter|mixBlendMode|isolation|content|quotes|counterReset|counterIncrement|listStyle|listStyleType|listStylePosition|tableLayout|borderCollapse|borderSpacing|captionSide|emptyCells|speak|resize|appearance|caretColor|accentColor|scrollBehavior|scrollSnapType|scrollSnapAlign|overscrollBehavior|touchAction|clip|mask|offsetPath|offsetDistance|offsetRotate|offsetAnchor|offsetPosition|value|defaultValue|onClick|onChange|onSubmit|onInput|onFocus|onBlur|onKeyDown|onKeyUp|onKeyPress|onMouseEnter|onMouseLeave|onTouchStart|onTouchEnd|autoCapitalize|autoCorrect|enterKeyHint|accept|multiple|required|disabled|readOnly|checked|selected|hidden|controls|loop|muted|playsInline|preload|poster|draggable|contentEditable|suppressHydrationWarning|dangerouslySetInnerHTML|xmlns:xlink|xml:space|preserveAspectRatio)$/i

const CODEY = /^(getItem|setItem|removeItem|querySelector|addEventListener|removeEventListener|classList\.|localStorage|sessionStorage|application\/|text\/|image\/|multipart\/|Bearer |[^\s@]+@[^\s@]+\.[^\s@]+$|#[0-9a-fA-F]{3,8}$|rgba?\(|\d+(\.\d+)?(px|rem|em|ms|vh|vw|%)$|[A-Z_]{3,}$|https?:|\/api\/|data:|blob:|[a-z0-9._-]+\.[a-z]{2,5}$)/i

const SKIP_SINGLE_WORDS = new RegExp('^(' + [
  'const', 'let', 'var', 'function', 'return', 'async', 'await', 'import', 'export',
  'default', 'true', 'false', 'null', 'undefined', 'string', 'number', 'boolean',
  'object', 'array', 'promise', 'props', 'state', 'value', 'event', 'target',
  'current', 'click', 'change', 'submit', 'focus', 'blur', 'input', 'div', 'span',
  'button', 'style', 'class', 'width', 'height', 'margin', 'padding', 'border',
  'display', 'position', 'flex', 'grid', 'none', 'auto', 'block', 'inline', 'hidden',
  'visible', 'solid', 'dashed', 'center', 'left', 'right', 'top', 'bottom', 'start',
  'end', 'small', 'medium', 'large', 'light', 'dark', 'primary', 'secondary',
  'success', 'danger', 'warning', 'info', 'error', 'debug', 'trace', 'log', 'warn',
  'copy', 'json', 'text', 'html', 'body', 'head', 'data', 'title', 'subject', 'memo',
  'task', 'user', 'admin', 'role', 'email', 'phone', 'date', 'time', 'year', 'month',
  'day', 'week', 'hour', 'minute', 'second', 'the', 'and', 'for', 'with', 'from',
  'that', 'this', 'your', 'you', 'are', 'was', 'were', 'has', 'have', 'had', 'not',
  'but', 'can', 'will', 'all', 'any', 'new', 'old', 'more', 'less', 'next', 'prev',
].join('|') + ')$')

function isHuman(text) {
  const s = clean(text)
  if (s.length < 2 || s.length > 700) return false
  if (!/[A-Za-z]{2}/.test(s)) return false
  if (!/\p{L}/u.test(s)) return false
  const words = s.split(' ')
  if (words.length === 1) {
    const w = words[0]
    const simpleSingle = /^[A-Z][a-z]+[.!?]?$/.test(w) || /^[A-Z]{2,4}$/.test(w) || /^[a-z]{4,}[.!?]?$/.test(w)
    if (!simpleSingle) return false
    if (/^[A-Z]{2,4}$/.test(w) && /^(GET|POST|PUT|PATCH|DELETE|HEAD|HTTP|HTTPS|JSON|HTML|CSS|SVG|PNG|JPEG|WEBP|PDF|DOCX|CSV|API|URL|UTC|GMT|ID|IP|UI|UX|OK)$/.test(w)) return false
    if (/^[a-z]+$/.test(w) && SKIP_SINGLE_WORDS.test(w)) return false
  }
  if (/[{}<>`]|=>|\$\{|\bclassName\b|\breturn\b|\bfunction\b|\bconst\b|\bvar\b/.test(s)) return false
  if (CODEY.test(s)) return false
  if (/^(fa-|fas |far |fab |fa |css|js|json|GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)\b/.test(s)) return false
  if (/^[a-z0-9_:/-]+$/.test(s) && (/[-_:/.@]/.test(s) || s.length < 4)) return false
  if (/^[A-Za-z]+[A-Z][A-Za-z]*$/.test(s)) return false
  if (/^[a-zA-Z_]+\.[a-zA-Z_.]+$/.test(s)) return false
  if (/^\d/.test(s) && !/[A-Za-z]{2}/.test(s.replace(/^[\d\s.:+-]+/, ''))) return false
  if (/^[a-z]+(-[a-z]+)+$/.test(s)) return false
  if (/^(true|false|null|undefined|nan|infinity)$/i.test(s)) return false
  if (/^[a-z]{1,3}$/.test(s)) return false
  if (/^[.#]?[a-z][a-z0-9_-]*$/.test(s) && /[.#_-]/.test(s)) return false
  if (/^(GET|POST|PUT|PATCH|DELETE)\s/.test(s)) return false
  // Skip JSX fragments that are only punctuation / separator glue.
  if (/^[\s.,;:!?•·\-–—/|()\[\]%]+$/.test(s)) return false
  if (/\b\d+(\.\d+)?(px|rem|em|vh|vw|%)\b.*\b\d+(\.\d+)?(px|rem|em|vh|vw|%)\b/.test(s)) return false
  if (/(max|min)-width:\s*\d+px/.test(s)) return false
  if (/^[\d.]+px(\s+[\d.]+(px)?)+$/.test(s)) return false
  if (/^repeat\(/.test(s)) return false
  if (/^\d+px\s+\d+px\s+\d+px$/.test(s)) return false
  if (/^\d+\s+\d+\s+\d+px$/.test(s)) return false
  return true
}

const found = new Set()
function add(raw) {
  if (typeof raw !== 'string') return
  const text = clean(decodeEntities(raw))
  if (isHuman(text)) found.add(text)
}

function visit(node, sf) {
  if (ts.isJsxText(node)) {
    const text = clean(node.getText(sf))
    if (text) add(text)
    return
  }
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    const parent = node.parent
    const text = node.text
    if (parent && ts.isJsxAttribute(parent)) {
      const attr = parent.name ? parent.name.getText(sf) : ''
      if (ATTR_SKIP.test(attr)) return
      add(text)
      return
    }
    if (parent && (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent) ||
      ts.isLiteralTypeNode(parent) || ts.isPropertySignature(parent) || ts.isEnumMember(parent))) return
    if (parent && ts.isPropertyAssignment(parent) && parent.name === node) return
    if (parent && ts.isCallExpression(parent)) {
      const callee = parent.expression.getText(sf)
      if (/^(require|import|fetch|console\.|localStorage|sessionStorage|querySelector|getElementById|setItem|getItem|removeItem|addEventListener|removeEventListener|dispatchEvent|setTimeout|setInterval|clearTimeout|clearInterval)/.test(callee)) return
    }
    if (parent && ts.isBinaryExpression(parent) &&
      /^(===|!==|==|!=)$/.test(parent.operatorToken.getText(sf))) return
    if (parent && ts.isCaseClause(parent)) return
    add(text)
  }
  ts.forEachChild(node, (child) => visit(child, sf))
}

for (const file of files) {
  const source = fs.readFileSync(file, 'utf8')
  const kind = file.endsWith('.tsx') || file.endsWith('.jsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind)
  visit(sf, sf)
}

const strings = [...found].sort((a, b) => a.localeCompare(b, 'en'))
const hash = crypto.createHash('sha256').update(JSON.stringify(strings)).digest('hex')
const payload = { version: 1, count: strings.length, hash, strings }
fs.mkdirSync(path.dirname(outFile), { recursive: true })
fs.writeFileSync(outFile, JSON.stringify(payload, null, 0) + '\n')
console.log(`[ui-catalog] ${strings.length} strings · ${hash.slice(0, 12)} · ${outFile}`)
