import { CallTemplateFunctionArgs, Context } from '@yaakapp/api';
import { TemplateFunctionPlugin } from '@yaakapp/api/lib/plugins/TemplateFunctionPlugin';

import { truncateTimestamp } from './util';

export const timestampFunctions: TemplateFunctionPlugin[] = [
    {
        name: 'timestamp.truncate',
        description: 'truncate timestamp to unit (default: current time, minute)',
        args: [
            {
                type: 'text',
                name: 'timestamp',
                label: 'Timestamp (ms)',
                placeholder: 'milliseconds timestamp (default: current time)',
                optional: true,
            },
            {
                type: 'select',
                name: 'unit',
                label: 'Unit',
                defaultValue: 'm',
                options: [
                    { label: 'second (s)', value: 's' },
                    { label: 'minute (m)', value: 'm' },
                    { label: 'hour (h)', value: 'h' },
                    { label: 'day (d)', value: 'd' },
                ],
            },
        ],
        onRender: (ctx: Context, args: CallTemplateFunctionArgs) => {
            let timestamp = args.values.timestamp as string;
            const unit = args.values.unit as string;
            if (!timestamp) {
                timestamp = Date.now().toString();
            }
            const ts = parseInt(timestamp, 10);
            if (isNaN(ts)) return Promise.resolve('');
            return Promise.resolve(truncateTimestamp(ts, unit).toString());
        },
    },
];
