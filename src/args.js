import { parseArgs } from 'node:util';
import { usageError } from './errors.js';

export function parseOptions(args, options, describeAccepted, kind = 'option') {
  const { values, positionals } = parse(args, options, describeAccepted, kind);
  return { values: Object.fromEntries(Object.entries(values).map(([flag, value]) => [flag, single(flag, value)])), positionals };
}

function parse(args, options, describeAccepted, kind) {
  try {
    return parseArgs({ args, options: repeatable(options), allowPositionals: true, strict: true });
  } catch (error) {
    throw usageError(`${unknownOption(error, kind) || error.message} ${describeAccepted()}`);
  }
}

function repeatable(options) {
  return Object.fromEntries(Object.entries(options).map(([flag, option]) => [flag, { ...option, multiple: option.type === 'string' }]));
}

function single(flag, value) {
  if (!Array.isArray(value)) return value;
  if (value.length > 1) throw usageError(`--${flag} is given ${value.length} times; give it once.`);
  if (!value[0].trim()) throw usageError(`--${flag} has an empty value; the API would ignore it and return everything.`);
  return value[0];
}

function unknownOption(error, kind) {
  if (error.code !== 'ERR_PARSE_ARGS_UNKNOWN_OPTION') return null;
  const match = /'(-[^']*)'/.exec(error.message);
  return `unknown ${kind} ${match ? match[1] : ''}`.trim() + '.';
}
