import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slugify, suffix } from '../src/slug.js';

// Expected values are Django 5.2.1 `slugify` output
test('slugify matches django.utils.text.slugify', () => {
  assert.equal(slugify('Hello World'), 'hello-world');
  assert.equal(slugify('ÄÖ Ünï'), 'ao-uni');
  assert.equal(slugify('!!!'), '');
  assert.equal(slugify('  a--b__c  '), 'a-b__c');
  assert.equal(slugify('Ça va? Oui_ça va'), 'ca-va-oui_ca-va');
  assert.equal(slugify('x y'), 'x-y');
});

test('the duplicate suffix is 8 hex characters', () => {
  assert.match(suffix(), /^[0-9a-f]{8}$/);
});
