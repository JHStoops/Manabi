import type { AnalyzerToken, ExampleSentenceRules } from '@manabi/core';
import { disambiguate } from './segment';

const WORDS = /[\p{L}\p{M}\p{N}]+/gu;
const REGIONAL = /(?<!\p{L})(?:vosotr[oa]s|vuestr[oa]s?|os|vos)(?!\p{L})/iu;

/** A verb form only vosotros or vos takes: habláis, hablad, tenés. */
const isRegional = ({ pos }: AnalyzerToken) =>
  pos[0] === 'verb' && (pos.includes('2p') || pos.includes('vos'));

/**
 * FR-235 for Spanish. The course teaches the forms all of Latin America understands, so sentences
 * with vosotros (Spain) or vos (Argentina and others) are left out.
 */
export const exampleSentences: ExampleSentenceRules = {
  language: 'spa',
  maxLength: 10,
  lengthOf: (text) => (text.match(WORDS) ?? []).length,
  suits: (text, tokens) => !REGIONAL.test(text) && !disambiguate(tokens).some(isRegional),
  enoughPerWord: 40,
};
