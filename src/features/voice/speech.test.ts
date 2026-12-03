import { phoneLanguage, speechLang } from './speech'

describe('speechLang', () => {
  it('uses the phone language when nothing is chosen', () => {
    expect(speechLang('', 'es-PE')).toBe('es-PE')
  })
  it('keeps the phone region when it matches the choice', () => {
    expect(speechLang('es', 'es-PE')).toBe('es-PE')
    expect(speechLang('en', 'en-GB')).toBe('en-GB')
  })
  it('falls back to a generic region otherwise', () => {
    expect(speechLang('en', 'es-PE')).toBe('en-US')
    expect(speechLang('es', 'en-US')).toBe('es-419')
  })
  it('maps the phone language to a toggle option', () => {
    expect(phoneLanguage('es-MX')).toBe('es')
    expect(phoneLanguage('pt-BR')).toBe('en')
  })
})
