import { CallTemplateFunctionArgs, Context, HttpUrlParameter } from '@yaakapp/api';

export function extractPath(url: string): string {
    try {
        const urlObj = new URL(url);
        return urlObj.pathname;
    } catch {
        const match = url.match(/^https?:\/\/[^\/]+(\/[^?]*)/);
        return match ? match[1]! : '';
    }
}

// Fetch a request by id and return its fully-rendered URL ('' if not found).
export async function renderRequestUrl(
    ctx: Context,
    requestId: string,
    purpose: CallTemplateFunctionArgs['purpose']
): Promise<string> {
    const httpRequest = await ctx.httpRequest.getById({ id: requestId });
    if (httpRequest == null) return '';
    return String(
        await ctx.templates.render({
            data: httpRequest.url,
            purpose: purpose,
        })
    );
}

export async function renderRequestPath(
    ctx: Context,
    requestId: string,
    purpose: CallTemplateFunctionArgs['purpose']
): Promise<string> {
    const httpRequest = await ctx.httpRequest.getById({ id: requestId });
    if (httpRequest == null) return '';

    const [urlWithoutQuery] = httpRequest.url.split('?');
    return extractPath(
        String(
            await ctx.templates.render({
                data: urlWithoutQuery ?? '',
                purpose: purpose,
            })
        )
    );
}

export async function getRequestParam(
    ctx: Context,
    requestId: string,
    paramName: string,
    purpose: CallTemplateFunctionArgs['purpose']
): Promise<string> {
    const httpRequest = await ctx.httpRequest.getById({ id: requestId });
    if (httpRequest == null) return '';

    const foundParam = collectParams(httpRequest.url, httpRequest.urlParameters).find(
        (p) => p.name === paramName && !referencesQueryArgsFunction(p.value)
    );

    return String(
        await ctx.templates.render({
            data: foundParam?.value ?? '',
            purpose: purpose,
        })
    );
}

export async function getRequestHeader(
    ctx: Context,
    requestId: string,
    headerName: string,
    purpose: CallTemplateFunctionArgs['purpose']
): Promise<string> {
    const httpRequest = await ctx.httpRequest.getById({ id: requestId });
    if (httpRequest == null) return '';

    const foundHeader = httpRequest.headers.find(
        (h) => h.enabled !== false && h.name.toLowerCase() === headerName.toLowerCase()
    );

    return String(
        await ctx.templates.render({
            data: foundHeader?.value ?? '',
            purpose: purpose,
        })
    );
}

export async function getQueryArgs(
    ctx: Context,
    requestId: string,
    exclude: Set<string>,
    purpose: CallTemplateFunctionArgs['purpose']
): Promise<{ name: string; value: string }[]> {
    const httpRequest = await ctx.httpRequest.getById({ id: requestId });
    if (httpRequest == null) return [];

    const params = collectParams(httpRequest.url, httpRequest.urlParameters).filter(
        (p) => !exclude.has(p.name) && !referencesQueryArgsFunction(p.value)
    );

    return Promise.all(
        params.map(async (p) => ({
            name: p.name,
            value: String(
                await ctx.templates.render({
                    data: p.value,
                    purpose: purpose,
                })
            ),
        }))
    );
}

function collectParams(
    url: string,
    urlParameters: HttpUrlParameter[]
): { name: string; value: string }[] {
    const result: { name: string; value: string }[] = [];

    const querystring = url.split('?')[1] ?? '';
    new URLSearchParams(querystring).forEach((value, name) => {
        result.push({ name, value });
    });

    for (const p of urlParameters) {
        if (p.enabled === false || !p.name) continue;
        result.push({ name: p.name, value: p.value ?? '' });
    }

    return result;
}

function referencesQueryArgsFunction(value: string): boolean {
    return value.includes('query_args_str') || value.includes('query_args_format');
}
