const LISTED = 20;

const text = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll(/\r\n?|\n/g, '&#10;');

const said = ({ at, id, name, quote, text: words }) => {
  const line = [quote && `“${quote}”`, [name, words].filter(Boolean).join(': ')];
  return `<event id="${text(id)}" timestamp="${text(at)}">${text(line.filter(Boolean).join(' — '))}</event>`;
};

// LobeHub draws a message that opens with this block as a card sent by the connector, and leaves
// `guidance` out of it. A blank line would end the block, so every part stays on one line.
export function card({ comments, prompt, title }) {
  const listed = comments.slice(-LISTED);
  const omitted = comments.length - listed.length;
  return [
    '<mcpEvent connector="artideck" connectorName="Artideck" event="comment">',
    ...listed.map(said),
    ...(omitted ? [`<omitted count="${omitted}" />`] : []),
    `<guidance>${text(prompt)}</guidance>`,
    `<instruction>${text(title)}</instruction>`,
    '</mcpEvent>',
  ].join('\n');
}
