import { CallTemplateFunctionArgs, Context } from '@yaakapp/api';
import { TemplateFunctionPlugin } from '@yaakapp/api/lib/plugins/TemplateFunctionPlugin';

import { readFileSync, existsSync } from 'node:fs';
import { defaultEnvPath, parseProps, evalExpression } from './util';

export const functions: TemplateFunctionPlugin[] = [
    {
        name: 'get_env_var',
        description: 'Read a value by key from a .env style file',
        args: [
            {
                type: 'text',
                name: 'key',
                label: 'Key',
                placeholder: 'env key',
            },
            {
                type: 'text',
                name: 'env_path',
                label: 'Env File Path',
                placeholder: 'path to env file (default: <yaak-data-dir>/.env)',
                optional: true,
            },
        ],
        onRender: (ctx: Context, args: CallTemplateFunctionArgs) => {
            const key = args.values.key as string;
            const envPath = (args.values.env_path as string) || defaultEnvPath();
            if (!existsSync(envPath)) {
                throw new Error(`env file not found: ${envPath}`);
            }
            const content = readFileSync(envPath, 'utf-8');
            const dict = parseProps(content);
            return Promise.resolve(dict[key] ?? '');
        },
    },
    {
        name: 'eval',
        description: 'evaluate a numeric expression',
        args: [
            {
                type: 'text',
                name: 'expression',
                label: 'Expression',
                placeholder: "e.g. ${[ truncate_timestamp(unit='m') ]} / 1000",
            },
        ],
        onRender: (ctx: Context, args: CallTemplateFunctionArgs) => {
            const expression = ((args.values.expression as string) ?? '').trim();
            if (!expression) return Promise.resolve('');
            try {
                return Promise.resolve(evalExpression(expression).toString());
            } catch (e) {
                return Promise.resolve(`ERROR: ${(e as Error).message}`);
            }
        },
    },
];
