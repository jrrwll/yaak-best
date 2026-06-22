import { CallTemplateFunctionArgs, Context } from '@yaakapp/api';

export function hideUnless(name: string, value: string) {
    return (_ctx: Context, args: CallTemplateFunctionArgs) => ({
        hidden: args.values[name] !== value,
    });
}

export function showWhenChecked(name: string) {
    return (_ctx: Context, args: CallTemplateFunctionArgs) => ({
        hidden: args.values[name] !== true,
    });
}

export function hideWhenChecked(name: string) {
    return (_ctx: Context, args: CallTemplateFunctionArgs) => ({
        hidden: args.values[name] === true,
    });
}

export function hideUnlessBehavior(behavior: string) {
    return (_ctx: Context, args: { values: Record<string, unknown> }) => ({
        hidden: args.values.behavior !== behavior,
    });
}
