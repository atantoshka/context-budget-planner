export interface IniSection {
  name: string;
  values: Record<string, string>;
}

export class IniError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'IniError';
  }
}

function stripComment(line: string): string {
  const cuts = [line.indexOf('#'), line.indexOf(';')].filter((index) => index >= 0);
  if (cuts.length === 0) return line;
  return line.slice(0, Math.min(...cuts));
}

export function parseIni(text: string): IniSection[] {
  const sections: IniSection[] = [];
  let current: IniSection | null = null;

  text.split(/\r?\n/).forEach((raw, index) => {
    const line = stripComment(raw).trim();
    if (line === '') return;
    const lineNumber = index + 1;

    const header = /^\[([^\]]+)\]$/.exec(line);
    if (header !== null) {
      const name = header[1].trim();
      if (name === '') throw new IniError(`line ${lineNumber}: empty section name`);
      if (sections.some((section) => section.name === name)) {
        throw new IniError(`line ${lineNumber}: duplicate section ${name}`);
      }
      current = { name, values: {} };
      sections.push(current);
      return;
    }

    if (current === null) throw new IniError(`line ${lineNumber}: entry outside a section`);
    const equals = line.indexOf('=');
    if (equals <= 0) throw new IniError(`line ${lineNumber}: expected key = value`);
    const key = line.slice(0, equals).trim();
    const value = line.slice(equals + 1).trim();
    if (key === '') throw new IniError(`line ${lineNumber}: empty key`);
    if (Object.hasOwn(current.values, key)) {
      throw new IniError(`line ${lineNumber}: duplicate key ${key}`);
    }
    current.values[key] = value;
  });

  if (sections.length === 0) throw new IniError('no sections found');
  return sections;
}
