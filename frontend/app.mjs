import { makeCalendar } from './calendar.mjs'

const byId = id => document.getElementById(id)
const selected = new Map()
const pageSize = 12
const day = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium', timeZone: 'Europe/Moscow',
})
const time = new Intl.DateTimeFormat('ru-RU', {
  timeStyle: 'short', timeZone: 'Europe/Moscow',
})
let query = ''
let page = 1
let loading = null

function element(tag, text, className) {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  if (className) node.className = className
  return node
}

function schedule(event) {
  const start = new Date(event.starts_at)
  const end = new Date(event.ends_at)
  const startDay = day.format(start)
  const endDay = day.format(end)
  const endLabel = startDay === endDay ? time.format(end) : endDay + ' ' + time.format(end)
  return startDay + ' · ' + time.format(start) + ' – ' + endLabel
}

function updateSelection() {
  byId('count').textContent = selected.size
  byId('empty').hidden = selected.size > 0
  byId('download').disabled = selected.size === 0
  byId('export-status').textContent = ''
  const rows = [...selected.values()].map(event => {
    const row = element('li')
    const remove = element('button', 'Убрать', 'secondary')
    remove.type = 'button'
    remove.setAttribute('aria-label', 'Убрать событие «' + event.title + '»')
    remove.onclick = () => {
      selected.delete(event.id)
      const checkbox = document.getElementById('event-' + event.id)
      if (checkbox) checkbox.checked = false
      updateSelection()
      byId('selection-title').focus()
    }
    row.append(element('span', event.title), remove)
    return row
  })
  byId('selected-events').replaceChildren(...rows)
}

function renderEvent(event) {
  const row = element('li')
  const label = element('label', '', 'event')
  const checkbox = document.createElement('input')
  checkbox.type = 'checkbox'
  checkbox.id = 'event-' + event.id
  checkbox.checked = selected.has(event.id)
  checkbox.setAttribute('aria-label', 'Выбрать событие «' + event.title + '»')
  checkbox.onchange = () => {
    if (checkbox.checked) selected.set(event.id, event)
    else selected.delete(event.id)
    updateSelection()
  }
  const details = element('span')
  details.append(
    element('span', schedule(event), 'event-date'),
    element('span', event.title),
    element('span', event.venue.name, 'venue'),
    element('span', event.venue.formatted_address, 'address'),
  )
  label.append(checkbox, details)
  row.append(label)
  return row
}

async function load(targetPage) {
  loading?.abort()
  const controller = new AbortController()
  loading = controller
  byId('retry').hidden = true
  byId('pagination').hidden = true
  byId('catalog-status').textContent = 'Загружаем события…'
  byId('events').replaceChildren()
  const params = new URLSearchParams({
    page: targetPage,
    page_size: pageSize,
    include: 'venue',
    status: 'published',
    sort: 'starts_at',
  })
  if (query) params.set('q', query)

  try {
    const response = await fetch('/api/v1/events?' + params, { signal: controller.signal })
    if (!response.ok) throw new Error('HTTP ' + response.status)
    const { data, meta } = await response.json()
    if (loading !== controller) return
    page = meta.page
    const totalPages = Math.max(1, Math.ceil(meta.total / meta.page_size))
    byId('events').replaceChildren(...data.map(renderEvent))
    byId('catalog-status').textContent = data.length ? 'Найдено событий: ' + meta.total : 'События не найдены.'
    byId('previous').disabled = page <= 1
    byId('next').disabled = page >= totalPages
    byId('page-label').textContent = page + ' из ' + totalPages
    byId('pagination').hidden = totalPages <= 1
  } catch {
    if (controller.signal.aborted) return
    byId('catalog-status').textContent = 'Афиша недоступна. Проверьте запуск сервера событий.'
    byId('retry').hidden = false
    byId('retry').onclick = () => load(targetPage)
  }
}

byId('search-form').onsubmit = event => {
  event.preventDefault()
  query = byId('query').value.trim()
  load(1)
}
byId('previous').onclick = () => load(page - 1)
byId('next').onclick = () => load(page + 1)

byId('download').onclick = () => {
  const sorted = [...selected.values()].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
  if (!sorted.length) return
  const blob = new Blob([makeCalendar(sorted)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'kazan-events.ics'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  byId('export-status').textContent = 'Файл сформирован. Событий: ' + sorted.length
}

load(1)
