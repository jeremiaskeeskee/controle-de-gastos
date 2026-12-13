import { describe, expect, it } from 'vitest'
import { decideStart } from '../cloud'
import { state, tx } from './fixtures'

const A = state({ transactions: [tx({ description: 'nuvem' })] })
const B = state({ transactions: [tx({ description: 'local' })] })
const legacy = state({ transactions: [tx({ description: 'antigo' })] })

describe('decideStart (qual versão do caderno abrir)', () => {
  it('usa a nuvem quando não há nada pendente neste aparelho', () => {
    const d = decideStart({ data: A, updatedAt: '2026-05-02T00:00:00Z' }, { data: B, updatedAt: '2026-05-01T00:00:00Z', dirty: false }, null)
    expect(d).toMatchObject({ use: 'remote', data: A })
  })

  it('alterações feitas offline e mais novas que a nuvem vencem e são enviadas', () => {
    const d = decideStart({ data: A, updatedAt: '2026-05-01T00:00:00Z' }, { data: B, updatedAt: '2026-05-02T00:00:00Z', dirty: true }, null)
    expect(d).toMatchObject({ use: 'local', data: B, upload: true })
  })

  it('se outro aparelho salvou depois, a nuvem vence mesmo com pendência antiga', () => {
    const d = decideStart({ data: A, updatedAt: '2026-05-03T00:00:00Z' }, { data: B, updatedAt: '2026-05-02T00:00:00Z', dirty: true }, null)
    expect(d.use).toBe('remote')
  })

  it('conta nova aproveita os dados antigos deste navegador', () => {
    expect(decideStart(null, null, legacy)).toMatchObject({ use: 'legacy', data: legacy })
  })

  it('conta nova sem nada vira um caderno novo (boas-vindas)', () => {
    expect(decideStart(null, null, null)).toEqual({ use: 'new' })
    expect(decideStart(null, null, state())).toEqual({ use: 'new' })
  })
})
