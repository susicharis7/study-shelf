import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(cleanup)

// On a busy computer, 1 second is too short. A test never waits longer than it has to.
configure({ asyncUtilTimeout: 4000 })

// jsdom has no windows yet. A real one also blocks the page behind it and closes with Esc.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
  this.openedBy = document.activeElement
  this.querySelector('input, button')?.focus()
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
  this.openedBy.focus()
}

// jsdom can't scroll.
Element.prototype.scrollIntoView = () => {}

// jsdom has no layout, so nothing ever changes its size.
globalThis.ResizeObserver = class {
  observe() {}
  disconnect() {}
}
