import { definePlugin, defineRule } from 'vite-plus/lint/plugins';

const directives = ['help: ', '@ts-expect-error', '@ts-check', 'oxlint-disable', '@type'];
const simplified = /^simplified: .+; upgrade when \S/;
const workaround = /^workaround: .+; remove when \S/;

const allowed = (text) =>
  simplified.test(text) ||
  workaround.test(text) ||
  directives.some((prefix) => text.startsWith(prefix));

const rule = defineRule({
  meta: {
    messages: {
      prefix:
        'Remove the comment, or start it with "simplified: <limit>; upgrade when <what to check>" or "workaround: <tool, version and gap>; remove when <what to check>". Directives a tool reads and "help:" are also allowed. The rule: https://github.com/yearofthedan/snippets/blob/main/plugins/dev-skills/rules/comments.md',
    },
  },
  create(context) {
    return {
      Program(node) {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type === 'Shebang') continue;
          const text = comment.value
            .replace(/^[\s*]+/, '')
            .split('\n')[0]
            .trim();
          if (!allowed(text)) {
            context.report({ node, loc: comment.loc, messageId: 'prefix' });
          }
        }
      },
    };
  },
});

export default definePlugin({
  meta: { name: 'comments' },
  rules: { 'allowed-prefix': rule },
});
