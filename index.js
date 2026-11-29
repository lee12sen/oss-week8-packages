'use strict';

/**
 * @lee12sen/oss-week8-packages
 * GitHub Packages(npm)에 배포되는 간단한 유틸리티 라이브러리
 */

function greet(name = 'World') {
  return `Hello, ${name}!`;
}

function add(a, b) {
  if (typeof a !== 'number' || typeof b !== 'number') {
    throw new TypeError('add() expects two numbers');
  }
  return a + b;
}

function awesomeFunction() {
  const message = 'awesomeFunction from @lee12sen/oss-week8-packages';
  console.log(message);
  return message;
}

module.exports = { greet, add, awesomeFunction };
