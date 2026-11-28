'use strict';
// Drop-in for buffer-equal-constant-time@1.0.1 without buffer.SlowBuffer (removed in Node 25).
var Buffer = require('buffer').Buffer;

module.exports = bufferEq;

function bufferEq(a, b) {
  if (!Buffer.isBuffer(a) || !Buffer.isBuffer(b)) {
    return false;
  }
  if (a.length !== b.length) {
    return false;
  }
  var c = 0;
  for (var i = 0; i < a.length; i++) {
    c |= a[i] ^ b[i];
  }
  return c === 0;
}

var origBufEqual = Buffer.prototype.equal;
bufferEq.install = function () {
  Buffer.prototype.equal = function equal(that) {
    return bufferEq(this, that);
  };
};
bufferEq.restore = function () {
  Buffer.prototype.equal = origBufEqual;
};
