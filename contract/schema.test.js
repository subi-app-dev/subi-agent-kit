import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RESOURCES, SCHEMA_URL, API_VERSION } from '../src/resources.js';

const PAGING = new Set(['limit', 'offset']);

test("the CLI's filters are exactly the live API's filters", async () => {
  const response = await fetch(process.env.SUBI_SCHEMA_URL || SCHEMA_URL, { headers: { Accept: 'application/json' } });
  assert.equal(response.status, 200, 'the public schema answers without a key');
  const schema = await response.json();
  for (const [name, resource] of Object.entries(RESOURCES)) {
    const operation = schema.paths[`/public/${API_VERSION}/${resource.path}`]?.get;
    assert.ok(operation, `the API still lists ${resource.path}`);
    const live = operation.parameters.filter((p) => p.in === 'query' && !PAGING.has(p.name)).map((p) => p.name).sort();
    assert.deepEqual(Object.keys(resource.filters).sort(), live, `${name} filters differ from the live API: update src/resources.js and release`);
    assert.ok(schema.paths[`/public/${API_VERSION}/${resource.path}{id}/`]?.get, `the API still serves ${resource.path}{id}/`);
  }
});
