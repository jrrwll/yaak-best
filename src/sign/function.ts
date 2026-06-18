import { CallTemplateFunctionArgs, Context } from '@yaakapp/api';
import { TemplateFunctionPlugin } from '@yaakapp/api/lib/plugins/TemplateFunctionPlugin';

import { createHash } from 'node:crypto';

export const signFunctions: TemplateFunctionPlugin[] = [
    {
        name: 'md5',
        description: 'MD5 hash',
        args: [
            {
                type: 'text',
                name: 'input',
                label: 'Input',
                placeholder: 'text to hash',
                multiLine: true,
            },
            {
                type: 'select',
                name: 'format',
                label: 'Format',
                defaultValue: 'hex',
                options: [
                    { label: 'Hex', value: 'hex' },
                    { label: 'Base64', value: 'base64' },
                    { label: 'Base64 URL Safe', value: 'base64_url_safe' },
                ],
            },
        ],
        onRender: (ctx: Context, args: CallTemplateFunctionArgs) => {
            const input = args.values.input as string;
            const format = (args.values.format as string) || 'hex';
            const digest = createHash('md5').update(input).digest();

            if (format === 'base64') {
                return Promise.resolve(digest.toString('base64'));
            }

            if (format === 'base64_url_safe') {
                return Promise.resolve(digest.toString('base64url'));
            }

            return Promise.resolve(digest.toString('hex'));
        },
    },
];
