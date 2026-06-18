import { CallTemplateFunctionArgs, Context } from '@yaakapp/api';
import { TemplateFunctionPlugin } from '@yaakapp/api/lib/plugins/TemplateFunctionPlugin';

export const stringFunctions: TemplateFunctionPlugin[] = [
    {
        name: 'string.upper',
        description: 'string upper case',
        args: [
            {
                type: 'text',
                name: 'input',
                placeholder: 'input text',
                multiLine: true,
            },
        ],
        onRender: (ctx: Context, args: CallTemplateFunctionArgs) => {
            const input = args.values.input as string;
            return Promise.resolve(input.toUpperCase());
        },
    },
    {
        name: 'string.lower',
        description: 'string lower case',
        args: [
            {
                type: 'text',
                name: 'input',
                placeholder: 'input text',
                multiLine: true,
            },
        ],
        onRender: (ctx: Context, args: CallTemplateFunctionArgs) => {
            const input = args.values.input as string;
            return Promise.resolve(input.toLowerCase());
        },
    },
];
