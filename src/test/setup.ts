import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'

// jsdom has no modal dialogs: open and close them as plain elements.
HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
  this.dispatchEvent(new Event('close'))
}
