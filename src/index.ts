import { CallTemplateFunctionArgs, Context, PluginDefinition } from '@yaakapp/api';
import { functions } from './function';
import { requestFunctions } from './request/function';
import { signFunctions } from './sign/function';
import { stringFunctions } from './string/function';
import { timestampFunctions } from './timestamp/function';

import { authPlugin } from './auth';

export const plugin: PluginDefinition = {
    authentication: authPlugin,
    templateFunctions: [
        ...requestFunctions,
        ...stringFunctions,
        ...signFunctions,
        ...timestampFunctions,
        ...functions,
    ],
};
