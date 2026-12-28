import { RESOURCES } from '../resources.js';
import { usageError } from '../errors.js';

export function parseId(resourceName, args) {
  const [id, ...rest] = args;
  if (!id || rest.length || !/^\d+$/.test(id)) {
    throw usageError(`usage: subi ${resourceName} get <id>, where <id> is the numeric id a list returns.`);
  }
  return id;
}

export async function runGet({ resourceName, args, client, baseUrl }) {
  const id = parseId(resourceName, args);
  return client.getJson(new URL(`${RESOURCES[resourceName].path}${id}/`, baseUrl));
}
