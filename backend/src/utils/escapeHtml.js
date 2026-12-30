const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

/** Plain text to HTML: escaped, with line breaks kept. */
function textToHtml(value) {
  return escapeHtml(value).replace(/\r?\n/g, '<br/>');
}

module.exports = { escapeHtml, textToHtml };
