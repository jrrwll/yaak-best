import { join } from 'node:path';
import { homedir, platform } from 'node:os';

export function defaultEnvPath(): string {
    const env_file_name = '.env';
    const home = homedir();
    const appDirName = 'app.yaak.desktop';
    switch (platform()) {
        case 'darwin':
            return join(home, 'Library', 'Application Support', appDirName, env_file_name);
        case 'win32':
            return join(
                process.env.APPDATA || join(home, 'AppData', 'Roaming'),
                appDirName,
                env_file_name
            );
        default:
            return join(
                process.env.XDG_DATA_HOME || join(home, '.local', 'share'),
                appDirName,
                env_file_name
            );
    }
}

export function parseProps(content: string): Record<string, string> {
    const result: Record<string, string> = {};
    for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq === -1) continue;
        const key = line.slice(0, eq).trim();
        let value = line.slice(eq + 1).trim();
        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }
        result[key] = value;
    }
    return result;
}

export function renderTemplate(template: string, renderData: Record<string, any>): string {
    if (!template) return '';
    if (!renderData) return template;

    return template.replace(/\$\{([^}]+)}/g, (match, key) => {
        const cleanKey = key.trim();

        const value = renderData[cleanKey];

        if (value === undefined || value === null) {
            return `???${cleanKey}???`;
        }

        return String(value);
    });
}

export function evalExpression(expr: string): number {
    if (!/^[0-9+\-*/%.()eE\s]+$/.test(expr)) {
        throw new Error(`invalid characters in expression: ${expr}`);
    }
    // eslint-disable-next-line no-new-func
    const result = Function(`"use strict"; return (${expr});`)();
    if (typeof result !== 'number' || !isFinite(result)) {
        throw new Error(`expression did not evaluate to a finite number: ${expr}`);
    }
    return result;
}
