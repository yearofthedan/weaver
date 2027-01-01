import { definePlugin, defineRule } from 'vite-plus/lint/plugins';

const prefixes = [
  'simplified: ',
  'help: ',
  '@ts-expect-error',
  '@ts-check',
  'oxlint-disable',
  '@type',
];
const workaround = /^workaround: https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/issues\/\d+/;
const workaroundWithTrigger = /^workaround: .+; remove when \S/;

const allowed = (text) =>
  workaround.test(text) ||
  workaroundWithTrigger.test(text) ||
  prefixes.some((prefix) => text.startsWith(prefix));

const rule = defineRule({
  meta: {
    messages: {
      prefix:
        'A comment is allowed only with one of the prefixes this repo allows: simplified:, workaround: with a GitHub issue link or with "; remove when <what to check>", help:, @ts-expect-error, @ts-check, oxlint-disable or @type. Why there is almost never a reason for a comment: https://github.com/yearofthedan/snippets/blob/main/plugins/dev-skills/rules/comments.md',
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
