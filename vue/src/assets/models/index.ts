import catalog from './catalog.json'

export type ModelId = keyof typeof catalog

const files = import.meta.glob<string>('./*/*.svg', {
    eager: true,
    import: 'default',
    query: '?url&no-inline',
})

export const modelBounds = (id: ModelId) => catalog[id].bounds

export const modelHref = (id: ModelId, view?: string) => {
    const model = catalog[id]
    const selected = view && model.views.includes(view) ? view : model.views[0]
    const symbol = selected === 'default' ? id : `${id}-${selected}`
    return `${files[`./${model.category}/${id}.svg`]}#rts-${symbol}`
}
