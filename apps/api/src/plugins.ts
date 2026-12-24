import { createLanguagePluginRegistry } from '@manabi/core';
import { japanese } from '@manabi/lang-ja/src/server';
import { spanish } from '@manabi/lang-es/src/server';
import { russian } from '@manabi/lang-ru/src/server';

/** The language plugins this server ships, by code (SDD section 4); a course row names its plugin. */
export const languagePlugins = createLanguagePluginRegistry([japanese, spanish, russian]);
