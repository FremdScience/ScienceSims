/** Small HTML controls for mission instruments. All dynamic field content is escaped. */
export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[char]));
export function button(action, label, selected = false) {
  return `<button data-m="bench:${escape(action)}" aria-pressed="${selected}" class="${selected ? 'selected' : ''}">${escape(label)}</button>`;
}
export function select(state, key, label, options) {
  return `<label>${escape(label)}<select data-field="${key}"><option value="">Choose…</option>${options.map(o =>
    `<option value="${escape(o)}" ${state[key] === o ? 'selected' : ''}>${escape(o)}</option>`).join('')}</select></label>`;
}
export function input(state, key, label, decimal = false) {
  return `<label>${escape(label)}<input data-field="${key}" value="${escape(state[key])}" inputmode="${decimal ? 'decimal' : 'text'}" autocomplete="off" spellcheck="false"></label>`;
}
export function art(label, shapes, viewBox = '0 0 320 140') {
  return `<svg class="bench-art" viewBox="${viewBox}" role="img" aria-label="${escape(label)}">${shapes}</svg>`;
}
export function panel(title, display, controls, submit) {
  return `<div class="bench"><div class="bench-display"><h4>${escape(title)}</h4>${display}</div><div class="bench-controls">${controls}${submit ? `<button class="primary" data-m="bench:submit">${escape(submit)}</button>` : ''}</div></div>`;
}
export const note = message => ({note:message});
export const retry = message => ({wrong:message});
export const finish = message => ({complete:message});
export function nextStage(state, message) {
  state.stage = (state.stage || 0) + 1;
  return note(message);
}
