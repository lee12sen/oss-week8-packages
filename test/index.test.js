'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { greet, add } = require('../index');

test('greet() returns a greeting', () => {
  assert.strictEqual(greet('OSS'), 'Hello, OSS!');
  assert.strictEqual(greet(), 'Hello, World!');
});

test('add() sums two numbers', () => {
  assert.strictEqual(add(1, 2), 3);
});

test('add() rejects non-numbers', () => {
  assert.throws(() => add('1', 2), TypeError);
});
