import { CallTemplateFunctionArgs, Context } from '@yaakapp/api';
import { TemplateFunctionPlugin } from '@yaakapp/api/lib/plugins/TemplateFunctionPlugin';
import {
    getQueryArgs,
    getRequestHeader,
    getRequestParam,
    renderRequestPath,
    renderRequestUrl,
} from './util';
import { renderTemplate } from '../util';

const activeQueryArgRenderRequestIds = new Set<string>();

async function resolveRequestId(ctx: Context): Promise<string> {
    return (await ctx.window.requestId()) || '';
}

export const requestFunctions: TemplateFunctionPlugin[] = [
    {
        name: 'req.path',
        description: 'the URL path of the current request',
        args: [],
        onRender: async (ctx: Context, args: CallTemplateFunctionArgs): Promise<string> => {
            const requestId = await resolveRequestId(ctx);
            if (!requestId) return 'ERROR: no current request';
            return renderRequestPath(ctx, requestId, args.purpose);
        },
    },
    {
        name: 'req.url',
        description: 'the full URL of the current request',
        args: [],
        onRender: async (ctx: Context, args: CallTemplateFunctionArgs): Promise<string> => {
            const requestId = await resolveRequestId(ctx);
            if (!requestId) return 'ERROR: no current request';
            if (activeQueryArgRenderRequestIds.has(requestId)) return '';
            return renderRequestUrl(ctx, requestId, args.purpose);
        },
    },
    {
        name: 'req.method',
        description: 'the HTTP method of the current request',
        args: [],
        onRender: async (ctx: Context, args: CallTemplateFunctionArgs): Promise<string> => {
            const requestId = await resolveRequestId(ctx);
            if (!requestId) return 'ERROR: no current request';
            const httpRequest = await ctx.httpRequest.getById({ id: requestId });
            if (httpRequest == null) return '';
            return httpRequest.method ?? '';
        },
    },
    {
        name: 'req.header',
        description: "the current request's header value by name",
        args: [
            {
                type: 'text',
                name: 'name',
                label: 'Header Name',
                placeholder: 'e.g. Content-Type',
            },
        ],
        onRender: async (ctx: Context, args: CallTemplateFunctionArgs): Promise<string> => {
            const requestId = await resolveRequestId(ctx);
            if (!requestId) return 'ERROR: no current request';

            const name = (args.values.name as string) || '';
            if (!name) return '';

            return getRequestHeader(ctx, requestId, name, args.purpose);
        },
    },
    {
        name: 'req.query_args_join',
        description: "join the request's query args, e.g. k1=v1&k2=v2",
        args: [
            {
                type: 'text',
                name: 'sep_inner',
                label: 'Inner separator (key/value)',
                placeholder: 'default: =',
                optional: true,
            },
            {
                type: 'text',
                name: 'sep_outer',
                label: 'Outer separator (between pairs)',
                placeholder: 'default: &',
                optional: true,
            },
            {
                type: 'checkbox',
                name: 'sort',
                label: 'Sort by key',
                defaultValue: 'true',
            },
            {
                type: 'text',
                name: 'exclude_args',
                label: 'Exclude args (comma-separated)',
                placeholder: 'e.g. sign,token',
                optional: true,
                defaultValue: 'sign',
            },
        ],
        onRender: async (ctx: Context, args: CallTemplateFunctionArgs): Promise<string> => {
            const requestId = await resolveRequestId(ctx);
            if (!requestId) return 'ERROR: no current request';
            if (activeQueryArgRenderRequestIds.has(requestId)) return '';

            activeQueryArgRenderRequestIds.add(requestId);
            try {
                const sepInner = (args.values.sep_inner as string) || '=';
                const sepOuter = (args.values.sep_outer as string) || '&';
                const sort = args.values.sort === true || args.values.sort === 'true';
                const exclude = new Set(
                    ((args.values.exclude_args as string) || '')
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                );

                const pairs = await getQueryArgs(ctx, requestId, exclude, args.purpose);
                if (sort) {
                    pairs.sort((a, b) => a.name.localeCompare(b.name));
                }
                return pairs.map((p) => `${p.name}${sepInner}${p.value}`).join(sepOuter);
            } finally {
                activeQueryArgRenderRequestIds.delete(requestId);
            }
        },
    },
    {
        name: 'req.query_args_format',
        description:
            'Generate formated string based on a custom template with dynamic query params',
        args: [
            {
                type: 'text',
                name: 'template',
                label: 'Signature Template',
                placeholder: 'e.g., appId=${appId}&nonceStr=${nonceStr}&timestamp=${timestamp}',
            },
        ],
        onRender: async (ctx: Context, args: CallTemplateFunctionArgs): Promise<string> => {
            const template = args.values.template as string;
            const requestId = await resolveRequestId(ctx);

            if (!requestId) {
                return 'ERROR: no current request';
            }
            if (!template) {
                return 'ERROR: please provide a template string';
            }
            if (activeQueryArgRenderRequestIds.has(requestId)) return '';

            activeQueryArgRenderRequestIds.add(requestId);
            try {
                const variableRegex = /\$\{([^}]+)}/g;
                const requiredKeys = new Set<string>();
                let match;
                while ((match = variableRegex.exec(template)) !== null) {
                    const key = match[1];
                    if (key) {
                        requiredKeys.add(key);
                    }
                }
                const dynamicParamsPromises = Array.from(requiredKeys).map(async (key) => {
                    const value = await getRequestParam(ctx, requestId, key, args.purpose);
                    return { key, value };
                });
                const dynamicParamsResults = await Promise.all(dynamicParamsPromises);

                const renderData: Record<string, any> = {};
                for (const { key, value } of dynamicParamsResults) {
                    renderData[key] = value;
                }
                return renderTemplate(template, renderData);
            } finally {
                activeQueryArgRenderRequestIds.delete(requestId);
            }
        },
    },
];
