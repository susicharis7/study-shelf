const canScroll = (element) =>
  element.scrollHeight > element.clientHeight &&
  /auto|scroll/.test(getComputedStyle(element).overflowY)

/** Whether a swipe that starts at `target` scrolls a part of `element`, or all of it. */
function scrollsInside(element, target) {
  for (let part = target; element.contains(part); part = part.parentElement) {
    if (canScroll(part)) return true
  }
  return false
}

/**
 * Keeps the page still while `element` is open over it. On an iPhone, a swipe would move the page,
 * and with an open keyboard even everything. The mouse wheel moves it too. Two fingers still zoom.
 * Returns what ends it.
 */
export function lockPage(element) {
  function stop(event) {
    if (event.touches?.length > 1 || event.ctrlKey || scrollsInside(element, event.target)) return
    if (event.cancelable) event.preventDefault()
  }

  // On the whole page, because Safari doesn't tell `element` about swipes on the dark area around it.
  // React adds its listeners as passive, and those can't stop a swipe.
  const moves = ['touchmove', 'wheel']
  moves.forEach((move) => document.addEventListener(move, stop, { passive: false }))
  return () => moves.forEach((move) => document.removeEventListener(move, stop))
}
