import { card } from './card.mjs';
import { lh } from './lh.mjs';

const ID = /^[\da-z][\w-]{0,127}$/i;

function idOf(value, what) {
  if (typeof value === 'string' && ID.test(value)) return value;
  throw new Error(`${what} is not a LobeHub id`);
}

// The hub runs outside any conversation: without a scope, `lh` would use the space it was last
// switched to, not the one this conversation is in.
const scoped = ({ workspaceId } = {}) => ({
  ...process.env,
  LOBEHUB_WORKSPACE_ID: workspaceId ? idOf(workspaceId, 'workspaceId') : 'personal',
});

const summaryOf = (title, count) =>
  /[\u4E00-\u9FFF]/.test(title)
    ? `有 ${count} 处在 Artideck 等你回答`
    : `${count} waiting for your answer in Artideck`;

// LobeHub's words for what a link opens, which pick the card's icon.
const KINDS = { html: 'webpage', storyboard: 'video', verify: 'checklist' };

const nameOf = (type) => (type === 'html' ? 'HTML' : type[0].toUpperCase() + type.slice(1));

export const events = {
  // `topic send` queues behind a running turn, where `agent run` would take its place.
  async feedback({ comments, context, conversation, prompt, title }) {
    const topic = idOf(conversation, 'conversation');
    const message = comments?.length ? card({ comments, prompt, title }) : prompt;
    await lh(['topic', 'send', topic, '-c', message, '--json'], scoped(context));
  },

  async waiting({ context, conversation, count, title }) {
    const out = await lh(
      [
        'brief',
        'create',
        `--title=${title}`,
        `--summary=${summaryOf(title, count)}`,
        `--topic-id=${idOf(conversation, 'conversation')}`,
        `--agent-id=${idOf(context?.agentId, 'agentId')}`,
        '--json',
      ],
      scoped(context),
    );
    return { brief: idOf(JSON.parse(out).id, 'brief') };
  },

  async settled({ context, state }) {
    const brief = idOf(state?.brief, 'brief');
    try {
      await lh(['brief', 'resolve', brief, '--action', 'answered', '--json'], scoped(context));
    } catch (error) {
      if (!error.message.includes('Brief not found')) throw error;
    }
  },

  // Runs inside the agent's own turn, with the token LobeHub gave that turn.
  async checked({ paths, title, turn, type, url }) {
    await lh([
      'work',
      'create',
      `--url=${url}`,
      `--title=${title}`,
      `--description=Artideck · ${nameOf(type)}`,
      `--kind=${KINDS[type] ?? type}`,
      `--operation=${idOf(turn, 'turn')}`,
      ...paths.map((file) => `--covers=${file}`),
    ]);
  },
};
