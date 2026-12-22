import { Project, type SourceFile } from "ts-morph";

export function createThrowawaySourceFile(filePath: string, content: string): SourceFile {
  const project = new Project({ useInMemoryFileSystem: true });
  return project.createSourceFile(filePath, content);
}
