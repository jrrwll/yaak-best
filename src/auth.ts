import { CallHttpAuthenticationRequest, Context } from '@yaakapp/api';
import { AuthenticationPlugin } from '@yaakapp/api/lib/plugins/AuthenticationPlugin';

type AuthBehavior = 'header' | 'query_parameter';

export const authPlugin: AuthenticationPlugin = {
    name: 'sign_auth',
    label: 'Sign Auth',
    shortLabel: 'Sign',
    args: [
        {
            type: 'text',
            name: 'value',
            label: 'Value',
            multiLine: true,
        },
        {
            type: 'select',
            name: 'behavior',
            label: 'Behavior',
            defaultValue: 'query_parameter',
            options: [
                { label: 'Query Parameter', value: 'query_parameter' },
                { label: 'Header', value: 'header' },
            ],
        },
        {
            type: 'text',
            name: 'header_name',
            label: 'Header Name',
            defaultValue: 'Authorization',
            dynamic: hideUnlessBehavior('header'),
        },
        {
            type: 'text',
            name: 'header_prefix',
            label: 'Header Prefix',
            defaultValue: 'Bearer',
            optional: true,
            dynamic: hideUnlessBehavior('header'),
        },
        {
            type: 'text',
            name: 'parameter_name',
            label: 'Parameter Name',
            defaultValue: 'sign',
            dynamic: hideUnlessBehavior('query_parameter'),
        },
    ],
    onApply: (_ctx: Context, args: CallHttpAuthenticationRequest) => {
        const value = String(args.values.value ?? '').replace(/\r?\n/g, '');
        const behavior = args.values.behavior as AuthBehavior;

        if (behavior === 'query_parameter') {
            const name = String(args.values.parameter_name ?? '');
            return {
                setQueryParameters: name ? [{ name, value }] : [],
            };
        }

        const name = String(args.values.header_name ?? 'Authorization');
        const prefix = String(args.values.header_prefix ?? 'Bearer').trim();
        return {
            setHeaders: name
                ? [
                      {
                          name,
                          value: prefix ? `${prefix} ${value}` : value,
                      },
                  ]
                : [],
        };
    },
};

function hideUnlessBehavior(behavior: AuthBehavior) {
    return (_ctx: Context, args: { values: Record<string, unknown> }) => ({
        hidden: args.values.behavior !== behavior,
    });
}
