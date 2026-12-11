import type { FileFacts, Plugin, ProjectRule } from '@yearofthedan/warp';

type Export = FileFacts['exports'][number];

const isType = (declared: Export['declared'], byPath: Map<string, FileFacts>): boolean => {
  const member = byPath.get(declared.file)?.members.members.find((m) => m.name === declared.name);
  return member?.kind === 'type';
};

const singleValueExport: ProjectRule = {
  id: 'single-value-export',
  scope: 'project',
  check: ({ project, atFile }) => {
    const byPath = new Map(project.files.map((file) => [file.path, file]));
    return project.files.flatMap((file) => {
      if (!atFile(file.path).on) return [];
      const values = file.exports.filter((e) => !isType(e.declared, byPath));
      if (values.length < 2) return [];
      return [
        {
          rule: 'single-value-export',
          key: `single-value-export:${file.path}`,
          file: file.path,
          line: values[1].line,
          value: values.length,
          limit: 1,
          message: `${file.path} exports ${values.length} values: ${values.map((e) => e.name).join(', ')}.`,
        },
      ];
    });
  },
};

export default { rules: [singleValueExport] } satisfies Plugin;
