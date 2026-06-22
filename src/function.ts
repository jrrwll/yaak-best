import { CallTemplateFunctionArgs, Context } from '@yaakapp/api';
import { TemplateFunctionPlugin } from '@yaakapp/api/lib/plugins/TemplateFunctionPlugin';

import { readFileSync, existsSync } from 'node:fs';
import {
    defaultEnvPath,
    parseProps,
    evalExpression,
    shellCommand,
    pythonCommand,
    execCommand,
    ScriptType,
} from './util';
import { hideUnless, hideWhenChecked, showWhenChecked } from './yaak';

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
    {
        name: 'exec',
        description: 'execute a shell or python script',
        args: [
            {
                type: 'select',
                name: 'script_type',
                label: 'Script Type',
                defaultValue: 'python',
                options: [
                    { label: 'Python', value: 'python' },
                    { label: 'Shell', value: 'shell' },
                ],
            },
            {
                type: 'text',
                name: 'python_bin',
                label: 'Python Executable',
                placeholder: 'default: /usr/bin/env python',
                optional: true,
                dynamic: hideUnless('script_type', 'python'),
            },
            {
                type: 'checkbox',
                name: 'is_script_file',
                label: 'Script File',
                defaultValue: 'false',
            },
            {
                type: 'file',
                name: 'script_path',
                label: 'Script File Path',
                title: 'Select Script File',
                optional: true,
                dynamic: showWhenChecked('is_script_file'),
            },
            {
                type: 'editor',
                name: 'script_content',
                label: 'Script Content',
                language: 'python',
                rows: 10,
                optional: true,
                dynamic: hideWhenChecked('is_script_file'),
            },
        ],
        onRender: async (ctx: Context, args: CallTemplateFunctionArgs) => {
            const scriptType = ((args.values.script_type as string) || 'python') as ScriptType;
            const isScriptFile = args.values.is_script_file === true;
            const script = isScriptFile
                ? (args.values.script_path as string) || ''
                : (args.values.script_content as string) || '';

            if (!script) return '';

            const command =
                scriptType === 'shell'
                    ? shellCommand(script, isScriptFile)
                    : pythonCommand((args.values.python_bin as string) || '', script, isScriptFile);

            return execCommand(command.file, command.args);
        },
    },
];
