import { events } from './events.mjs';

const TRY_LATER = 75;

async function input() {
  let text = '';
  for await (const chunk of process.stdin.setEncoding('utf8')) text += chunk;
  return JSON.parse(text);
}

try {
  const name = process.argv[2];
  const payload = await input();
  const answer = Object.hasOwn(events, name) ? await events[name](payload) : undefined;
  if (answer) console.log(JSON.stringify(answer));
} catch (error) {
  console.error(error.message);
  process.exitCode = error.retry ? TRY_LATER : 1;
}
