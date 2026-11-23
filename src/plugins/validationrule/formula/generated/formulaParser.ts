/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/* eslint-disable -- Generated ANTLR parser and runtime. */
// @ts-nocheck -- Generated JavaScript.
/*! @license
Copyright (c) 2021, Salesforce.com, Inc.
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

* Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

* Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

* Neither the name of Salesforce.com nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

Copyright (c) 2012-2022 The ANTLR Project. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions
are met:

1. Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright
notice, this list of conditions and the following disclaimer in the
documentation and/or other materials provided with the distribution.

3. Neither name of copyright holders nor the names of its contributors
may be used to endorse or promote products derived from this software
without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
``AS IS'' AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL THE REGENTS OR
CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL,
EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO,
PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF
LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING
NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

*/
var Fn = Object.defineProperty;
var vn = (i, t, e) =>
  t in i ? Fn(i, t, { enumerable: !0, configurable: !0, writable: !0, value: e }) : (i[t] = e);
var A = (i, t, e) => vn(i, typeof t != 'symbol' ? t + '' : t, e);
var Un = { 763: () => {} },
  mn = {};
function ut(i) {
  var t = mn[i];
  if (t !== void 0) return t.exports;
  var e = (mn[i] = { exports: {} });
  return (Un[i](e, e.exports, ut), e.exports);
}
((ut.d = (i, t) => {
  for (var e in t)
    ut.o(t, e) && !ut.o(i, e) && Object.defineProperty(i, e, { enumerable: !0, get: t[e] });
}),
  (ut.o = (i, t) => Object.prototype.hasOwnProperty.call(i, t)));
var R = {};
ut.d(R, {
  MG: () => I,
  fr: () => Xt,
  sR: () => ye,
  Zo: () => Z,
  iH: () => wn,
  rt: () => gt,
  jB: () => we,
  M8: () => Ne,
  $t: () => Nt,
  aq: () => Ie,
  pG: () => ft,
  eP: () => te,
  KU: () => ot,
  zW: () => ee,
  IX: () => C,
  mY: () => v,
  a7: () => St,
  JG: () => k,
  ay: () => rt,
  X2: () => Ct,
  WU: () => Zt,
  Uw: () => Le,
  gw: () => Rt,
  iX: () => ne,
  re: () => _e,
  Pg: () => se,
  tD: () => Ce,
  R$: () => O,
  Dj: () => et,
  m7: () => tt,
  NZ: () => dt,
  xo: () => V,
  ou: () => d,
  qC: () => be,
  mD: () => $,
  Ay: () => jn,
});
var d = class {
  constructor() {
    ((this.source = null),
      (this.type = null),
      (this.channel = null),
      (this.start = null),
      (this.stop = null),
      (this.tokenIndex = null),
      (this.line = null),
      (this.column = null),
      (this._text = null));
  }
  getTokenSource() {
    return this.source[0];
  }
  getInputStream() {
    return this.source[1];
  }
  get text() {
    return this._text;
  }
  set text(t) {
    this._text = t;
  }
};
function Tt(i, t) {
  if (!Array.isArray(i) || !Array.isArray(t)) return !1;
  if (i === t) return !0;
  if (i.length !== t.length) return !1;
  for (let e = 0; e < i.length; e++)
    if (!(i[e] === t[e] || (i[e].equals && i[e].equals(t[e])))) return !1;
  return !0;
}
((d.INVALID_TYPE = 0),
  (d.EPSILON = -2),
  (d.MIN_USER_TOKEN_TYPE = 1),
  (d.EOF = -1),
  (d.DEFAULT_CHANNEL = 0),
  (d.HIDDEN_CHANNEL = 1));
var Mn = Math.round(Math.random() * Math.pow(2, 32));
function Nn(i) {
  if (!i) return 0;
  let t = typeof i,
    e = t === 'string' ? i : !(t !== 'object' || !i.toString) && i.toString();
  if (!e) return 0;
  let n,
    s,
    r = 3 & e.length,
    o = e.length - r,
    l = Mn,
    h = 3432918353,
    u = 461845907,
    c = 0;
  for (; c < o; )
    ((s =
      (255 & e.charCodeAt(c)) |
      ((255 & e.charCodeAt(++c)) << 8) |
      ((255 & e.charCodeAt(++c)) << 16) |
      ((255 & e.charCodeAt(++c)) << 24)),
      ++c,
      (s = ((65535 & s) * h + ((((s >>> 16) * h) & 65535) << 16)) & 4294967295),
      (s = (s << 15) | (s >>> 17)),
      (s = ((65535 & s) * u + ((((s >>> 16) * u) & 65535) << 16)) & 4294967295),
      (l ^= s),
      (l = (l << 13) | (l >>> 19)),
      (n = (5 * (65535 & l) + (((5 * (l >>> 16)) & 65535) << 16)) & 4294967295),
      (l = 27492 + (65535 & n) + (((58964 + (n >>> 16)) & 65535) << 16)));
  switch (((s = 0), r)) {
    case 3:
      s ^= (255 & e.charCodeAt(c + 2)) << 16;
    case 2:
      s ^= (255 & e.charCodeAt(c + 1)) << 8;
    case 1:
      ((s ^= 255 & e.charCodeAt(c)),
        (s = ((65535 & s) * h + ((((s >>> 16) * h) & 65535) << 16)) & 4294967295),
        (s = (s << 15) | (s >>> 17)),
        (s = ((65535 & s) * u + ((((s >>> 16) * u) & 65535) << 16)) & 4294967295),
        (l ^= s));
  }
  return (
    (l ^= e.length),
    (l ^= l >>> 16),
    (l = (2246822507 * (65535 & l) + (((2246822507 * (l >>> 16)) & 65535) << 16)) & 4294967295),
    (l ^= l >>> 13),
    (l = (3266489909 * (65535 & l) + (((3266489909 * (l >>> 16)) & 65535) << 16)) & 4294967295),
    (l ^= l >>> 16),
    l >>> 0
  );
}
var M = class i {
  constructor() {
    ((this.count = 0), (this.hash = 0));
  }
  update() {
    for (let t = 0; t < arguments.length; t++) {
      let e = arguments[t];
      if (e != null)
        if (Array.isArray(e)) this.update.apply(this, e);
        else {
          let n = 0;
          switch (typeof e) {
            case 'undefined':
            case 'function':
              continue;
            case 'number':
            case 'boolean':
              n = e;
              break;
            case 'string':
              n = Nn(e);
              break;
            default:
              e.updateHashCode
                ? e.updateHashCode(this)
                : console.log('No updateHashCode for ' + e.toString());
              continue;
          }
          ((n *= 3432918353),
            (n = (n << 15) | (n >>> 17)),
            (n *= 461845907),
            (this.count = this.count + 1));
          let s = this.hash ^ n;
          ((s = (s << 13) | (s >>> 19)), (s = 5 * s + 3864292196), (this.hash = s));
        }
    }
  }
  finish() {
    let t = this.hash ^ (4 * this.count);
    return (
      (t ^= t >>> 16),
      (t *= 2246822507),
      (t ^= t >>> 13),
      (t *= 3266489909),
      (t ^= t >>> 16),
      t
    );
  }
  static hashStuff() {
    let t = new i();
    return (t.update.apply(t, arguments), t.finish());
  }
};
function Ln(i) {
  return i ? (typeof i == 'string' ? Nn(i) : i.hashCode()) : -1;
}
function In(i, t) {
  return i && i.equals ? i.equals(t) : i === t;
}
function Hn(i) {
  return i === null ? 'null' : i;
}
function $(i) {
  return Array.isArray(i) ? '[' + i.map(Hn).join(', ') + ']' : 'null';
}
var D = class {
    constructor(t, e) {
      ((this.buckets = new Array(16)),
        (this.threshold = Math.floor(12)),
        (this.itemCount = 0),
        (this.hashFunction = t || Ln),
        (this.equalsFunction = e || In));
    }
    get(t) {
      if (t == null) return t;
      let e = this._getBucket(t);
      if (!e) return null;
      for (let n of e) if (this.equalsFunction(n, t)) return n;
      return null;
    }
    add(t) {
      return this.getOrAdd(t) === t;
    }
    getOrAdd(t) {
      this._expand();
      let e = this._getSlot(t),
        n = this.buckets[e];
      if (!n) return ((n = [t]), (this.buckets[e] = n), this.itemCount++, t);
      for (let s of n) if (this.equalsFunction(s, t)) return s;
      return (n.push(t), this.itemCount++, t);
    }
    has(t) {
      return this.get(t) != null;
    }
    values() {
      return this.buckets.filter((t) => t != null).flat(1);
    }
    toString() {
      return $(this.values());
    }
    get length() {
      return this.itemCount;
    }
    _getSlot(t) {
      return this.hashFunction(t) & (this.buckets.length - 1);
    }
    _getBucket(t) {
      return this.buckets[this._getSlot(t)];
    }
    _expand() {
      if (this.itemCount <= this.threshold) return;
      let t = this.buckets,
        e = 2 * this.buckets.length;
      ((this.buckets = new Array(e)), (this.threshold = Math.floor(0.75 * e)));
      for (let n of t)
        if (n)
          for (let s of n) {
            let r = this._getSlot(s),
              o = this.buckets[r];
            (o || ((o = []), (this.buckets[r] = o)), o.push(s));
          }
    }
  },
  L = class i {
    hashCode() {
      let t = new M();
      return (this.updateHashCode(t), t.finish());
    }
    evaluate(t, e) {}
    evalPrecedence(t, e) {
      return this;
    }
    static andContext(t, e) {
      if (t === null || t === i.NONE) return e;
      if (e === null || e === i.NONE) return t;
      let n = new We(t, e);
      return n.opnds.length === 1 ? n.opnds[0] : n;
    }
    static orContext(t, e) {
      if (t === null) return e;
      if (e === null) return t;
      if (t === i.NONE || e === i.NONE) return i.NONE;
      let n = new je(t, e);
      return n.opnds.length === 1 ? n.opnds[0] : n;
    }
  },
  We = class i extends L {
    constructor(t, e) {
      super();
      let n = new D();
      (t instanceof i
        ? t.opnds.map(function (r) {
            n.add(r);
          })
        : n.add(t),
        e instanceof i
          ? e.opnds.map(function (r) {
              n.add(r);
            })
          : n.add(e));
      let s = yn(n);
      if (s.length > 0) {
        let r = null;
        (s.map(function (o) {
          (r === null || o.precedence < r.precedence) && (r = o);
        }),
          n.add(r));
      }
      this.opnds = Array.from(n.values());
    }
    equals(t) {
      return this === t || (t instanceof i && Tt(this.opnds, t.opnds));
    }
    updateHashCode(t) {
      t.update(this.opnds, 'AND');
    }
    evaluate(t, e) {
      for (let n = 0; n < this.opnds.length; n++) if (!this.opnds[n].evaluate(t, e)) return !1;
      return !0;
    }
    evalPrecedence(t, e) {
      let n = !1,
        s = [];
      for (let o = 0; o < this.opnds.length; o++) {
        let l = this.opnds[o],
          h = l.evalPrecedence(t, e);
        if (((n |= h !== l), h === null)) return null;
        h !== L.NONE && s.push(h);
      }
      if (!n) return this;
      if (s.length === 0) return L.NONE;
      let r = null;
      return (
        s.map(function (o) {
          r = r === null ? o : L.andContext(r, o);
        }),
        r
      );
    }
    toString() {
      let t = this.opnds.map((e) => e.toString());
      return (t.length > 3 ? t.slice(3) : t).join('&&');
    }
  },
  je = class i extends L {
    constructor(t, e) {
      super();
      let n = new D();
      (t instanceof i
        ? t.opnds.map(function (r) {
            n.add(r);
          })
        : n.add(t),
        e instanceof i
          ? e.opnds.map(function (r) {
              n.add(r);
            })
          : n.add(e));
      let s = yn(n);
      if (s.length > 0) {
        let r = s.sort(function (l, h) {
            return l.compareTo(h);
          }),
          o = r[r.length - 1];
        n.add(o);
      }
      this.opnds = Array.from(n.values());
    }
    equals(t) {
      return this === t || (t instanceof i && Tt(this.opnds, t.opnds));
    }
    updateHashCode(t) {
      t.update(this.opnds, 'OR');
    }
    evaluate(t, e) {
      for (let n = 0; n < this.opnds.length; n++) if (this.opnds[n].evaluate(t, e)) return !0;
      return !1;
    }
    evalPrecedence(t, e) {
      let n = !1,
        s = [];
      for (let r = 0; r < this.opnds.length; r++) {
        let o = this.opnds[r],
          l = o.evalPrecedence(t, e);
        if (((n |= l !== o), l === L.NONE)) return L.NONE;
        l !== null && s.push(l);
      }
      return n
        ? (s.length === 0 ||
            s.map(function (r) {
              return r;
            }),
          null)
        : this;
    }
    toString() {
      let t = this.opnds.map((e) => e.toString());
      return (t.length > 3 ? t.slice(3) : t).join('||');
    }
  };
function yn(i) {
  let t = [];
  return (
    i.values().map(function (e) {
      e instanceof L.PrecedencePredicate && t.push(e);
    }),
    t
  );
}
function Sn(i, t) {
  if (i === null) {
    let e = { state: null, alt: null, context: null, semanticContext: null };
    return (t && (e.reachesIntoOuterContext = 0), e);
  }
  {
    let e = {};
    return (
      (e.state = i.state || null),
      (e.alt = i.alt === void 0 ? null : i.alt),
      (e.context = i.context || null),
      (e.semanticContext = i.semanticContext || null),
      t &&
        ((e.reachesIntoOuterContext = i.reachesIntoOuterContext || 0),
        (e.precedenceFilterSuppressed = i.precedenceFilterSuppressed || !1)),
      e
    );
  }
}
var y = class i {
    constructor(t, e) {
      (this.checkContext(t, e),
        (t = Sn(t)),
        (e = Sn(e, !0)),
        (this.state = t.state !== null ? t.state : e.state),
        (this.alt = t.alt !== null ? t.alt : e.alt),
        (this.context = t.context !== null ? t.context : e.context),
        (this.semanticContext =
          t.semanticContext !== null
            ? t.semanticContext
            : e.semanticContext !== null
              ? e.semanticContext
              : L.NONE),
        (this.reachesIntoOuterContext = e.reachesIntoOuterContext),
        (this.precedenceFilterSuppressed = e.precedenceFilterSuppressed));
    }
    checkContext(t, e) {
      (t.context !== null && t.context !== void 0) ||
        (e !== null && e.context !== null && e.context !== void 0) ||
        (this.context = null);
    }
    hashCode() {
      let t = new M();
      return (this.updateHashCode(t), t.finish());
    }
    updateHashCode(t) {
      t.update(this.state.stateNumber, this.alt, this.context, this.semanticContext);
    }
    equals(t) {
      return (
        this === t ||
        (t instanceof i &&
          this.state.stateNumber === t.state.stateNumber &&
          this.alt === t.alt &&
          (this.context === null ? t.context === null : this.context.equals(t.context)) &&
          this.semanticContext.equals(t.semanticContext) &&
          this.precedenceFilterSuppressed === t.precedenceFilterSuppressed)
      );
    }
    hashCodeForConfigSet() {
      let t = new M();
      return (t.update(this.state.stateNumber, this.alt, this.semanticContext), t.finish());
    }
    equalsForConfigSet(t) {
      return (
        this === t ||
        (t instanceof i &&
          this.state.stateNumber === t.state.stateNumber &&
          this.alt === t.alt &&
          this.semanticContext.equals(t.semanticContext))
      );
    }
    toString() {
      return (
        '(' +
        this.state +
        ',' +
        this.alt +
        (this.context !== null ? ',[' + this.context.toString() + ']' : '') +
        (this.semanticContext !== L.NONE ? ',' + this.semanticContext.toString() : '') +
        (this.reachesIntoOuterContext > 0 ? ',up=' + this.reachesIntoOuterContext : '') +
        ')'
      );
    }
  },
  C = class i {
    constructor(t, e) {
      ((this.start = t), (this.stop = e));
    }
    clone() {
      return new i(this.start, this.stop);
    }
    contains(t) {
      return t >= this.start && t < this.stop;
    }
    toString() {
      return this.start === this.stop - 1
        ? this.start.toString()
        : this.start.toString() + '..' + (this.stop - 1).toString();
    }
    get length() {
      return this.stop - this.start;
    }
  };
C.INVALID_INTERVAL = new C(-1, -2);
var v = class i {
    constructor() {
      ((this.intervals = null), (this.readOnly = !1));
    }
    first(t) {
      return this.intervals === null || this.intervals.length === 0
        ? d.INVALID_TYPE
        : this.intervals[0].start;
    }
    addOne(t) {
      this.addInterval(new C(t, t + 1));
    }
    addRange(t, e) {
      this.addInterval(new C(t, e + 1));
    }
    addInterval(t) {
      if (this.intervals === null) ((this.intervals = []), this.intervals.push(t.clone()));
      else {
        for (let e = 0; e < this.intervals.length; e++) {
          let n = this.intervals[e];
          if (t.stop < n.start) return void this.intervals.splice(e, 0, t);
          if (t.stop === n.start) return void (this.intervals[e] = new C(t.start, n.stop));
          if (t.start <= n.stop)
            return (
              (this.intervals[e] = new C(Math.min(n.start, t.start), Math.max(n.stop, t.stop))),
              void this.reduce(e)
            );
        }
        this.intervals.push(t.clone());
      }
    }
    addSet(t) {
      return (t.intervals !== null && t.intervals.forEach((e) => this.addInterval(e), this), this);
    }
    reduce(t) {
      if (t < this.intervals.length - 1) {
        let e = this.intervals[t],
          n = this.intervals[t + 1];
        e.stop >= n.stop
          ? (this.intervals.splice(t + 1, 1), this.reduce(t))
          : e.stop >= n.start &&
            ((this.intervals[t] = new C(e.start, n.stop)), this.intervals.splice(t + 1, 1));
      }
    }
    complement(t, e) {
      let n = new i();
      return (
        n.addInterval(new C(t, e + 1)),
        this.intervals !== null && this.intervals.forEach((s) => n.removeRange(s)),
        n
      );
    }
    contains(t) {
      if (this.intervals === null) return !1;
      for (let e = 0; e < this.intervals.length; e++) if (this.intervals[e].contains(t)) return !0;
      return !1;
    }
    removeRange(t) {
      if (t.start === t.stop - 1) this.removeOne(t.start);
      else if (this.intervals !== null) {
        let e = 0;
        for (let n = 0; n < this.intervals.length; n++) {
          let s = this.intervals[e];
          if (t.stop <= s.start) return;
          if (t.start > s.start && t.stop < s.stop) {
            this.intervals[e] = new C(s.start, t.start);
            let r = new C(t.stop, s.stop);
            return void this.intervals.splice(e, 0, r);
          }
          (t.start <= s.start && t.stop >= s.stop
            ? (this.intervals.splice(e, 1), (e -= 1))
            : t.start < s.stop
              ? (this.intervals[e] = new C(s.start, t.start))
              : t.stop < s.stop && (this.intervals[e] = new C(t.stop, s.stop)),
            (e += 1));
        }
      }
    }
    removeOne(t) {
      if (this.intervals !== null)
        for (let e = 0; e < this.intervals.length; e++) {
          let n = this.intervals[e];
          if (t < n.start) return;
          if (t === n.start && t === n.stop - 1) return void this.intervals.splice(e, 1);
          if (t === n.start) return void (this.intervals[e] = new C(n.start + 1, n.stop));
          if (t === n.stop - 1) return void (this.intervals[e] = new C(n.start, n.stop - 1));
          if (t < n.stop - 1) {
            let s = new C(n.start, t);
            return ((n.start = t + 1), void this.intervals.splice(e, 0, s));
          }
        }
    }
    toString(t, e, n) {
      return (
        (t = t || null),
        (e = e || null),
        (n = n || !1),
        this.intervals === null
          ? '{}'
          : t !== null || e !== null
            ? this.toTokenString(t, e)
            : n
              ? this.toCharString()
              : this.toIndexString()
      );
    }
    toCharString() {
      let t = [];
      for (let e = 0; e < this.intervals.length; e++) {
        let n = this.intervals[e];
        n.stop === n.start + 1
          ? n.start === d.EOF
            ? t.push('<EOF>')
            : t.push("'" + String.fromCharCode(n.start) + "'")
          : t.push(
              "'" + String.fromCharCode(n.start) + "'..'" + String.fromCharCode(n.stop - 1) + "'"
            );
      }
      return t.length > 1 ? '{' + t.join(', ') + '}' : t[0];
    }
    toIndexString() {
      let t = [];
      for (let e = 0; e < this.intervals.length; e++) {
        let n = this.intervals[e];
        n.stop === n.start + 1
          ? n.start === d.EOF
            ? t.push('<EOF>')
            : t.push(n.start.toString())
          : t.push(n.start.toString() + '..' + (n.stop - 1).toString());
      }
      return t.length > 1 ? '{' + t.join(', ') + '}' : t[0];
    }
    toTokenString(t, e) {
      let n = [];
      for (let s = 0; s < this.intervals.length; s++) {
        let r = this.intervals[s];
        for (let o = r.start; o < r.stop; o++) n.push(this.elementName(t, e, o));
      }
      return n.length > 1 ? '{' + n.join(', ') + '}' : n[0];
    }
    elementName(t, e, n) {
      return n === d.EOF ? '<EOF>' : n === d.EPSILON ? '<EPSILON>' : t[n] || e[n];
    }
    get length() {
      return this.intervals.map((t) => t.length).reduce((t, e) => t + e);
    }
  },
  T = class i {
    constructor() {
      ((this.atn = null),
        (this.stateNumber = i.INVALID_STATE_NUMBER),
        (this.stateType = null),
        (this.ruleIndex = 0),
        (this.epsilonOnlyTransitions = !1),
        (this.transitions = []),
        (this.nextTokenWithinRule = null));
    }
    toString() {
      return this.stateNumber;
    }
    equals(t) {
      return t instanceof i && this.stateNumber === t.stateNumber;
    }
    isNonGreedyExitState() {
      return !1;
    }
    addTransition(t, e) {
      (e === void 0 && (e = -1),
        this.transitions.length === 0
          ? (this.epsilonOnlyTransitions = t.isEpsilon)
          : this.epsilonOnlyTransitions !== t.isEpsilon && (this.epsilonOnlyTransitions = !1),
        e === -1 ? this.transitions.push(t) : this.transitions.splice(e, 1, t));
    }
  };
((T.INVALID_TYPE = 0),
  (T.BASIC = 1),
  (T.RULE_START = 2),
  (T.BLOCK_START = 3),
  (T.PLUS_BLOCK_START = 4),
  (T.STAR_BLOCK_START = 5),
  (T.TOKEN_START = 6),
  (T.RULE_STOP = 7),
  (T.BLOCK_END = 8),
  (T.STAR_LOOP_BACK = 9),
  (T.STAR_LOOP_ENTRY = 10),
  (T.PLUS_LOOP_BACK = 11),
  (T.LOOP_END = 12),
  (T.serializationNames = [
    'INVALID',
    'BASIC',
    'RULE_START',
    'BLOCK_START',
    'PLUS_BLOCK_START',
    'STAR_BLOCK_START',
    'TOKEN_START',
    'RULE_STOP',
    'BLOCK_END',
    'STAR_LOOP_BACK',
    'STAR_LOOP_ENTRY',
    'PLUS_LOOP_BACK',
    'LOOP_END',
  ]),
  (T.INVALID_STATE_NUMBER = -1));
var w = class extends T {
    constructor() {
      return (super(), (this.stateType = T.RULE_STOP), this);
    }
  },
  g = class {
    constructor(t) {
      if (t == null) throw 'target cannot be null.';
      ((this.target = t), (this.isEpsilon = !1), (this.label = null));
    }
  };
((g.EPSILON = 1),
  (g.RANGE = 2),
  (g.RULE = 3),
  (g.PREDICATE = 4),
  (g.ATOM = 5),
  (g.ACTION = 6),
  (g.SET = 7),
  (g.NOT_SET = 8),
  (g.WILDCARD = 9),
  (g.PRECEDENCE = 10),
  (g.serializationNames = [
    'INVALID',
    'EPSILON',
    'RANGE',
    'RULE',
    'PREDICATE',
    'ATOM',
    'ACTION',
    'SET',
    'NOT_SET',
    'WILDCARD',
    'PRECEDENCE',
  ]),
  (g.serializationTypes = {
    EpsilonTransition: g.EPSILON,
    RangeTransition: g.RANGE,
    RuleTransition: g.RULE,
    PredicateTransition: g.PREDICATE,
    AtomTransition: g.ATOM,
    ActionTransition: g.ACTION,
    SetTransition: g.SET,
    NotSetTransition: g.NOT_SET,
    WildcardTransition: g.WILDCARD,
    PrecedencePredicateTransition: g.PRECEDENCE,
  }));
var At = class extends g {
    constructor(t, e, n, s) {
      (super(t),
        (this.ruleIndex = e),
        (this.precedence = n),
        (this.followState = s),
        (this.serializationType = g.RULE),
        (this.isEpsilon = !0));
    }
    matches(t, e, n) {
      return !1;
    }
  },
  Bt = class extends g {
    constructor(t, e) {
      (super(t),
        (this.serializationType = g.SET),
        e != null ? (this.label = e) : ((this.label = new v()), this.label.addOne(d.INVALID_TYPE)));
    }
    matches(t, e, n) {
      return this.label.contains(t);
    }
    toString() {
      return this.label.toString();
    }
  },
  Gt = class extends Bt {
    constructor(t, e) {
      (super(t, e), (this.serializationType = g.NOT_SET));
    }
    matches(t, e, n) {
      return t >= e && t <= n && !super.matches(t, e, n);
    }
    toString() {
      return '~' + super.toString();
    }
  },
  ue = class extends g {
    constructor(t) {
      (super(t), (this.serializationType = g.WILDCARD));
    }
    matches(t, e, n) {
      return t >= e && t <= n;
    }
    toString() {
      return '.';
    }
  },
  Vt = class extends g {
    constructor(t) {
      super(t);
    }
  },
  $e = class {},
  Je = class extends $e {},
  ce = class extends Je {},
  dt = class extends ce {
    get ruleContext() {
      throw new Error('missing interface implementation');
    }
  },
  V = class extends ce {},
  mt = class extends V {},
  X = {
    toStringTree: function (i, t, e) {
      ((t = t || null), (e = e || null) !== null && (t = e.ruleNames));
      let n = X.getNodeText(i, t);
      n = (function (o) {
        return (o = o.replace(/\t/g, '\\t').replace(/\n/g, '\\n').replace(/\r/g, '\\r'));
      })(n);
      let s = i.getChildCount();
      if (s === 0) return n;
      let r = '(' + n + ' ';
      s > 0 && ((n = X.toStringTree(i.getChild(0), t)), (r = r.concat(n)));
      for (let o = 1; o < s; o++) ((n = X.toStringTree(i.getChild(o), t)), (r = r.concat(' ' + n)));
      return ((r = r.concat(')')), r);
    },
    getNodeText: function (i, t, e) {
      if (((t = t || null), (e = e || null) !== null && (t = e.ruleNames), t !== null)) {
        if (i instanceof dt) {
          let s = i.ruleContext.getAltNumber();
          return s != 0 ? t[i.ruleIndex] + ':' + s : t[i.ruleIndex];
        }
        if (i instanceof mt) return i.toString();
        if (i instanceof V && i.symbol !== null) return i.symbol.text;
      }
      let n = i.getPayload();
      return n instanceof d ? n.text : i.getPayload().toString();
    },
    getChildren: function (i) {
      let t = [];
      for (let e = 0; e < i.getChildCount(); e++) t.push(i.getChild(e));
      return t;
    },
    getAncestors: function (i) {
      let t = [];
      for (i = i.getParent(); i !== null; ) ((t = [i].concat(t)), (i = i.getParent()));
      return t;
    },
    findAllTokenNodes: function (i, t) {
      return X.findAllNodes(i, t, !0);
    },
    findAllRuleNodes: function (i, t) {
      return X.findAllNodes(i, t, !1);
    },
    findAllNodes: function (i, t, e) {
      let n = [];
      return (X._findAllNodes(i, t, e, n), n);
    },
    _findAllNodes: function (i, t, e, n) {
      e && i instanceof V
        ? i.symbol.type === t && n.push(i)
        : !e && i instanceof dt && i.ruleIndex === t && n.push(i);
      for (let s = 0; s < i.getChildCount(); s++) X._findAllNodes(i.getChild(s), t, e, n);
    },
    descendants: function (i) {
      let t = [i];
      for (let e = 0; e < i.getChildCount(); e++) t = t.concat(X.descendants(i.getChild(e)));
      return t;
    },
  },
  On = X,
  tt = class extends dt {
    constructor(t, e) {
      (super(), (this.parentCtx = t || null), (this.invokingState = e || -1));
    }
    depth() {
      let t = 0,
        e = this;
      for (; e !== null; ) ((e = e.parentCtx), (t += 1));
      return t;
    }
    isEmpty() {
      return this.invokingState === -1;
    }
    getSourceInterval() {
      return C.INVALID_INTERVAL;
    }
    get ruleContext() {
      return this;
    }
    getPayload() {
      return this;
    }
    getText() {
      return this.getChildCount() === 0
        ? ''
        : this.children
            .map(function (t) {
              return t.getText();
            })
            .join('');
    }
    getAltNumber() {
      return 0;
    }
    setAltNumber(t) {}
    getChild(t) {
      return null;
    }
    getChildCount() {
      return 0;
    }
    accept(t) {
      return t.visitChildren(this);
    }
    toStringTree(t, e) {
      return On.toStringTree(this, t, e);
    }
    toString(t, e) {
      ((t = t || null), (e = e || null));
      let n = this,
        s = '[';
      for (; n !== null && n !== e; ) {
        if (t === null) n.isEmpty() || (s += n.invokingState);
        else {
          let r = n.ruleIndex;
          s += r >= 0 && r < t.length ? t[r] : '' + r;
        }
        (n.parentCtx === null || (t === null && n.parentCtx.isEmpty()) || (s += ' '),
          (n = n.parentCtx));
      }
      return ((s += ']'), s);
    }
  },
  _ = class i {
    constructor(t) {
      this.cachedHashCode = t;
    }
    isEmpty() {
      return this === i.EMPTY;
    }
    hasEmptyPath() {
      return this.getReturnState(this.length - 1) === i.EMPTY_RETURN_STATE;
    }
    hashCode() {
      return this.cachedHashCode;
    }
    updateHashCode(t) {
      t.update(this.cachedHashCode);
    }
  };
((_.EMPTY = null),
  (_.EMPTY_RETURN_STATE = 2147483647),
  (_.globalNodeCount = 1),
  (_.id = _.globalNodeCount),
  (_.trace_atn_sim = !1));
var Y = class i extends _ {
    constructor(t, e) {
      let n = new M();
      return (n.update(t, e), super(n.finish()), (this.parents = t), (this.returnStates = e), this);
    }
    isEmpty() {
      return this.returnStates[0] === _.EMPTY_RETURN_STATE;
    }
    getParent(t) {
      return this.parents[t];
    }
    getReturnState(t) {
      return this.returnStates[t];
    }
    equals(t) {
      return (
        this === t ||
        (t instanceof i &&
          this.hashCode() === t.hashCode() &&
          Tt(this.returnStates, t.returnStates) &&
          Tt(this.parents, t.parents))
      );
    }
    toString() {
      if (this.isEmpty()) return '[]';
      {
        let t = '[';
        for (let e = 0; e < this.returnStates.length; e++)
          (e > 0 && (t += ', '),
            this.returnStates[e] !== _.EMPTY_RETURN_STATE
              ? ((t += this.returnStates[e]),
                this.parents[e] !== null ? (t = t + ' ' + this.parents[e]) : (t += 'null'))
              : (t += '$'));
        return t + ']';
      }
    }
    get length() {
      return this.returnStates.length;
    }
  },
  F = class i extends _ {
    constructor(t, e) {
      let n = 0,
        s = new M();
      (t !== null ? s.update(t, e) : s.update(1),
        (n = s.finish()),
        super(n),
        (this.parentCtx = t),
        (this.returnState = e));
    }
    getParent(t) {
      return this.parentCtx;
    }
    getReturnState(t) {
      return this.returnState;
    }
    equals(t) {
      return (
        this === t ||
        (t instanceof i &&
          this.hashCode() === t.hashCode() &&
          this.returnState === t.returnState &&
          (this.parentCtx == null ? t.parentCtx == null : this.parentCtx.equals(t.parentCtx)))
      );
    }
    toString() {
      let t = this.parentCtx === null ? '' : this.parentCtx.toString();
      return t.length === 0
        ? this.returnState === _.EMPTY_RETURN_STATE
          ? '$'
          : '' + this.returnState
        : this.returnState + ' ' + t;
    }
    get length() {
      return 1;
    }
    static create(t, e) {
      return e === _.EMPTY_RETURN_STATE && t === null ? _.EMPTY : new i(t, e);
    }
  },
  zt = class extends F {
    constructor() {
      super(null, _.EMPTY_RETURN_STATE);
    }
    isEmpty() {
      return !0;
    }
    getParent(t) {
      return null;
    }
    getReturnState(t) {
      return this.returnState;
    }
    equals(t) {
      return this === t;
    }
    toString() {
      return '$';
    }
  };
_.EMPTY = new zt();
var pt = class {
  constructor(t, e) {
    ((this.buckets = new Array(16)),
      (this.threshold = Math.floor(12)),
      (this.itemCount = 0),
      (this.hashFunction = t || Ln),
      (this.equalsFunction = e || In));
  }
  set(t, e) {
    this._expand();
    let n = this._getSlot(t),
      s = this.buckets[n];
    if (!s) return ((s = [[t, e]]), (this.buckets[n] = s), this.itemCount++, e);
    let r = s.find((o) => this.equalsFunction(o[0], t), this);
    if (r) {
      let o = r[1];
      return ((r[1] = e), o);
    }
    return (s.push([t, e]), this.itemCount++, e);
  }
  containsKey(t) {
    let e = this._getBucket(t);
    return !!e && !!e.find((n) => this.equalsFunction(n[0], t), this);
  }
  get(t) {
    let e = this._getBucket(t);
    if (!e) return null;
    let n = e.find((s) => this.equalsFunction(s[0], t), this);
    return n ? n[1] : null;
  }
  entries() {
    return this.buckets.filter((t) => t != null).flat(1);
  }
  getKeys() {
    return this.entries().map((t) => t[0]);
  }
  getValues() {
    return this.entries().map((t) => t[1]);
  }
  toString() {
    return (
      '[' +
      this.entries()
        .map((t) => '{' + t[0] + ':' + t[1] + '}')
        .join(', ') +
      ']'
    );
  }
  get length() {
    return this.itemCount;
  }
  _getSlot(t) {
    return this.hashFunction(t) & (this.buckets.length - 1);
  }
  _getBucket(t) {
    return this.buckets[this._getSlot(t)];
  }
  _expand() {
    if (this.itemCount <= this.threshold) return;
    let t = this.buckets,
      e = 2 * this.buckets.length;
    ((this.buckets = new Array(e)), (this.threshold = Math.floor(0.75 * e)));
    for (let n of t)
      if (n)
        for (let s of n) {
          let r = this._getSlot(s[0]),
            o = this.buckets[r];
          (o || ((o = []), (this.buckets[r] = o)), o.push(s));
        }
  }
};
function An(i, t) {
  if ((t == null && (t = tt.EMPTY), t.parentCtx === null || t === tt.EMPTY)) return _.EMPTY;
  let e = An(i, t.parentCtx),
    n = i.states[t.invokingState].transitions[0];
  return F.create(e, n.followState.stateNumber);
}
function kn(i, t, e) {
  if (i.isEmpty()) return i;
  let n = e.get(i) || null;
  if (n !== null) return n;
  if (((n = t.get(i)), n !== null)) return (e.set(i, n), n);
  let s = !1,
    r = [];
  for (let l = 0; l < r.length; l++) {
    let h = kn(i.getParent(l), t, e);
    if (s || h !== i.getParent(l)) {
      if (!s) {
        r = [];
        for (let u = 0; u < i.length; u++) r[u] = i.getParent(u);
        s = !0;
      }
      r[l] = h;
    }
  }
  if (!s) return (t.add(i), e.set(i, i), i);
  let o = null;
  return (
    (o =
      r.length === 0
        ? _.EMPTY
        : r.length === 1
          ? F.create(r[0], i.getReturnState(0))
          : new Y(r, i.returnStates)),
    t.add(o),
    e.set(o, o),
    e.set(i, o),
    o
  );
}
function Ze(i, t, e, n) {
  if (i === t) return i;
  if (i instanceof F && t instanceof F)
    return (function (s, r, o, l) {
      if (l !== null) {
        let u = l.get(s, r);
        if (u !== null || ((u = l.get(r, s)), u !== null)) return u;
      }
      let h = (function (u, c, p) {
        if (p) {
          if (u === _.EMPTY || c === _.EMPTY) return _.EMPTY;
        } else {
          if (u === _.EMPTY && c === _.EMPTY) return _.EMPTY;
          if (u === _.EMPTY) {
            let f = [c.returnState, _.EMPTY_RETURN_STATE],
              N = [c.parentCtx, null];
            return new Y(N, f);
          }
          if (c === _.EMPTY) {
            let f = [u.returnState, _.EMPTY_RETURN_STATE],
              N = [u.parentCtx, null];
            return new Y(N, f);
          }
        }
        return null;
      })(s, r, o);
      if (h !== null) return (l !== null && l.set(s, r, h), h);
      if (s.returnState === r.returnState) {
        let u = Ze(s.parentCtx, r.parentCtx, o, l);
        if (u === s.parentCtx) return s;
        if (u === r.parentCtx) return r;
        let c = F.create(u, s.returnState);
        return (l !== null && l.set(s, r, c), c);
      }
      {
        let u = null;
        if (
          ((s === r || (s.parentCtx !== null && s.parentCtx === r.parentCtx)) && (u = s.parentCtx),
          u !== null)
        ) {
          let N = [s.returnState, r.returnState];
          s.returnState > r.returnState && ((N[0] = r.returnState), (N[1] = s.returnState));
          let S = new Y([u, u], N);
          return (l !== null && l.set(s, r, S), S);
        }
        let c = [s.returnState, r.returnState],
          p = [s.parentCtx, r.parentCtx];
        s.returnState > r.returnState &&
          ((c[0] = r.returnState), (c[1] = s.returnState), (p = [r.parentCtx, s.parentCtx]));
        let f = new Y(p, c);
        return (l !== null && l.set(s, r, f), f);
      }
    })(i, t, e, n);
  if (e) {
    if (i instanceof zt) return i;
    if (t instanceof zt) return t;
  }
  return (
    i instanceof F && (i = new Y([i.getParent()], [i.returnState])),
    t instanceof F && (t = new Y([t.getParent()], [t.returnState])),
    (function (s, r, o, l) {
      if (l !== null) {
        let S = l.get(s, r);
        if (S !== null || ((S = l.get(r, s)), S !== null))
          return (
            _.trace_atn_sim && console.log('mergeArrays a=' + s + ',b=' + r + ' -> previous'),
            S
          );
      }
      let h = 0,
        u = 0,
        c = 0,
        p = new Array(s.returnStates.length + r.returnStates.length).fill(0),
        f = new Array(s.returnStates.length + r.returnStates.length).fill(null);
      for (; h < s.returnStates.length && u < r.returnStates.length; ) {
        let S = s.parents[h],
          U = r.parents[u];
        if (s.returnStates[h] === r.returnStates[u]) {
          let H = s.returnStates[h];
          ((H === _.EMPTY_RETURN_STATE && S === null && U === null) ||
          (S !== null && U !== null && S === U)
            ? ((f[c] = S), (p[c] = H))
            : ((f[c] = Ze(S, U, o, l)), (p[c] = H)),
            (h += 1),
            (u += 1));
        } else
          s.returnStates[h] < r.returnStates[u]
            ? ((f[c] = S), (p[c] = s.returnStates[h]), (h += 1))
            : ((f[c] = U), (p[c] = r.returnStates[u]), (u += 1));
        c += 1;
      }
      if (h < s.returnStates.length)
        for (let S = h; S < s.returnStates.length; S++)
          ((f[c] = s.parents[S]), (p[c] = s.returnStates[S]), (c += 1));
      else
        for (let S = u; S < r.returnStates.length; S++)
          ((f[c] = r.parents[S]), (p[c] = r.returnStates[S]), (c += 1));
      if (c < f.length) {
        if (c === 1) {
          let S = F.create(f[0], p[0]);
          return (l !== null && l.set(s, r, S), S);
        }
        ((f = f.slice(0, c)), (p = p.slice(0, c)));
      }
      let N = new Y(f, p);
      return N.equals(s)
        ? (l !== null && l.set(s, r, s),
          _.trace_atn_sim && console.log('mergeArrays a=' + s + ',b=' + r + ' -> a'),
          s)
        : N.equals(r)
          ? (l !== null && l.set(s, r, r),
            _.trace_atn_sim && console.log('mergeArrays a=' + s + ',b=' + r + ' -> b'),
            r)
          : ((function (S) {
              let U = new pt();
              for (let H = 0; H < S.length; H++) {
                let Xe = S[H];
                U.containsKey(Xe) || U.set(Xe, Xe);
              }
              for (let H = 0; H < S.length; H++) S[H] = U.get(S[H]);
            })(f),
            l !== null && l.set(s, r, N),
            _.trace_atn_sim && console.log('mergeArrays a=' + s + ',b=' + r + ' -> ' + N),
            N);
    })(i, t, e, n)
  );
}
var Q = class i {
    constructor() {
      this.data = new Uint32Array(1);
    }
    set(t) {
      (i._checkIndex(t), this._resize(t), (this.data[t >>> 5] |= 1 << (t % 32)));
    }
    get(t) {
      i._checkIndex(t);
      let e = t >>> 5;
      return !(e >= this.data.length || !(this.data[e] & (1 << (t % 32))));
    }
    clear(t) {
      i._checkIndex(t);
      let e = t >>> 5;
      e < this.data.length && (this.data[e] &= ~(1 << t));
    }
    or(t) {
      let e = Math.min(this.data.length, t.data.length);
      for (let n = 0; n < e; ++n) this.data[n] |= t.data[n];
      if (this.data.length < t.data.length) {
        this._resize((t.data.length << 5) - 1);
        let n = t.data.length;
        for (let s = e; s < n; ++s) this.data[s] = t.data[s];
      }
    }
    values() {
      let t = new Array(this.length),
        e = 0,
        n = this.data.length;
      for (let s = 0; s < n; ++s) {
        let r = this.data[s];
        for (; r !== 0; ) {
          let o = r & -r;
          ((t[e++] = (s << 5) + i._bitCount(o - 1)), (r ^= o));
        }
      }
      return t;
    }
    minValue() {
      for (let t = 0; t < this.data.length; ++t) {
        let e = this.data[t];
        if (e !== 0) {
          let n = 0;
          for (; !(1 & e); ) (n++, (e >>= 1));
          return n + 32 * t;
        }
      }
      return 0;
    }
    hashCode() {
      return M.hashStuff(this.values());
    }
    equals(t) {
      return t instanceof i && Tt(this.data, t.data);
    }
    toString() {
      return '{' + this.values().join(', ') + '}';
    }
    get length() {
      return this.data.map((t) => i._bitCount(t)).reduce((t, e) => t + e, 0);
    }
    _resize(t) {
      let e = (t + 32) >>> 5;
      if (e <= this.data.length) return;
      let n = new Uint32Array(e);
      (n.set(this.data), n.fill(0, this.data.length), (this.data = n));
    }
    static _checkIndex(t) {
      if (t < 0) throw new RangeError('index cannot be negative');
    }
    static _bitCount(t) {
      return (
        (t =
          ((t = (858993459 & (t -= (t >> 1) & 1431655765)) + ((t >> 2) & 858993459)) + (t >> 4)) &
          252645135),
        (t += t >> 8),
        (0 + (t += t >> 16)) & 63
      );
    }
  },
  St = class i {
    constructor(t) {
      this.atn = t;
    }
    getDecisionLookahead(t) {
      if (t === null) return null;
      let e = t.transitions.length,
        n = [];
      for (let s = 0; s < e; s++) {
        n[s] = new v();
        let r = new D();
        (this._LOOK(t.transition(s).target, null, _.EMPTY, n[s], r, new Q(), !1, !1),
          (n[s].length === 0 || n[s].contains(i.HIT_PRED)) && (n[s] = null));
      }
      return n;
    }
    LOOK(t, e, n) {
      let s = new v(),
        r = (n = n || null) !== null ? An(t.atn, n) : null;
      return (this._LOOK(t, e, r, s, new D(), new Q(), !0, !0), s);
    }
    _LOOK(t, e, n, s, r, o, l, h) {
      let u = new y({ state: t, alt: 0, context: n }, null);
      if (!r.has(u)) {
        if ((r.add(u), t === e)) {
          if (n === null) return void s.addOne(d.EPSILON);
          if (n.isEmpty() && h) return void s.addOne(d.EOF);
        }
        if (t instanceof w) {
          if (n === null) return void s.addOne(d.EPSILON);
          if (n.isEmpty() && h) return void s.addOne(d.EOF);
          if (n !== _.EMPTY) {
            let c = o.get(t.ruleIndex);
            try {
              o.clear(t.ruleIndex);
              for (let p = 0; p < n.length; p++) {
                let f = this.atn.states[n.getReturnState(p)];
                this._LOOK(f, e, n.getParent(p), s, r, o, l, h);
              }
            } finally {
              c && o.set(t.ruleIndex);
            }
            return;
          }
        }
        for (let c = 0; c < t.transitions.length; c++) {
          let p = t.transitions[c];
          if (p.constructor === At) {
            if (o.get(p.target.ruleIndex)) continue;
            let f = F.create(n, p.followState.stateNumber);
            try {
              (o.set(p.target.ruleIndex), this._LOOK(p.target, e, f, s, r, o, l, h));
            } finally {
              o.clear(p.target.ruleIndex);
            }
          } else if (p instanceof Vt)
            l ? this._LOOK(p.target, e, n, s, r, o, l, h) : s.addOne(i.HIT_PRED);
          else if (p.isEpsilon) this._LOOK(p.target, e, n, s, r, o, l, h);
          else if (p.constructor === ue) s.addRange(d.MIN_USER_TOKEN_TYPE, this.atn.maxTokenType);
          else {
            let f = p.label;
            f !== null &&
              (p instanceof Gt && (f = f.complement(d.MIN_USER_TOKEN_TYPE, this.atn.maxTokenType)),
              s.addSet(f));
          }
        }
      }
    }
  };
St.HIT_PRED = d.INVALID_TYPE;
var I = class {
  constructor(t, e) {
    ((this.grammarType = t),
      (this.maxTokenType = e),
      (this.states = []),
      (this.decisionToState = []),
      (this.ruleToStartState = []),
      (this.ruleToStopState = null),
      (this.modeNameToStartState = {}),
      (this.ruleToTokenType = null),
      (this.lexerActions = null),
      (this.modeToStartState = []));
  }
  nextTokensInContext(t, e) {
    return new St(this).LOOK(t, null, e);
  }
  nextTokensNoContext(t) {
    return (
      t.nextTokenWithinRule !== null ||
        ((t.nextTokenWithinRule = this.nextTokensInContext(t, null)),
        (t.nextTokenWithinRule.readOnly = !0)),
      t.nextTokenWithinRule
    );
  }
  nextTokens(t, e) {
    return e === void 0 ? this.nextTokensNoContext(t) : this.nextTokensInContext(t, e);
  }
  addState(t) {
    (t !== null && ((t.atn = this), (t.stateNumber = this.states.length)), this.states.push(t));
  }
  removeState(t) {
    this.states[t.stateNumber] = null;
  }
  defineDecisionState(t) {
    return (
      this.decisionToState.push(t),
      (t.decision = this.decisionToState.length - 1),
      t.decision
    );
  }
  getDecisionState(t) {
    return this.decisionToState.length === 0 ? null : this.decisionToState[t];
  }
  getExpectedTokens(t, e) {
    if (t < 0 || t >= this.states.length) throw 'Invalid state number.';
    let n = this.states[t],
      s = this.nextTokens(n);
    if (!s.contains(d.EPSILON)) return s;
    let r = new v();
    for (
      r.addSet(s), r.removeOne(d.EPSILON);
      e !== null && e.invokingState >= 0 && s.contains(d.EPSILON);
    ) {
      let o = this.states[e.invokingState].transitions[0];
      ((s = this.nextTokens(o.followState)),
        r.addSet(s),
        r.removeOne(d.EPSILON),
        (e = e.parentCtx));
    }
    return (s.contains(d.EPSILON) && r.addOne(d.EOF), r);
  }
};
I.INVALID_ALT_NUMBER = 0;
var de = class extends T {
    constructor() {
      (super(), (this.stateType = T.BASIC));
    }
  },
  lt = class extends T {
    constructor() {
      return (super(), (this.decision = -1), (this.nonGreedy = !1), this);
    }
  },
  it = class extends lt {
    constructor() {
      return (super(), (this.endState = null), this);
    }
  },
  Ft = class extends T {
    constructor() {
      return (super(), (this.stateType = T.BLOCK_END), (this.startState = null), this);
    }
  },
  nt = class extends T {
    constructor() {
      return (super(), (this.stateType = T.LOOP_END), (this.loopBackState = null), this);
    }
  },
  pe = class extends T {
    constructor() {
      return (
        super(),
        (this.stateType = T.RULE_START),
        (this.stopState = null),
        (this.isPrecedenceRule = !1),
        this
      );
    }
  },
  tn = class extends lt {
    constructor() {
      return (super(), (this.stateType = T.TOKEN_START), this);
    }
  },
  fe = class extends lt {
    constructor() {
      return (super(), (this.stateType = T.PLUS_LOOP_BACK), this);
    }
  },
  vt = class extends T {
    constructor() {
      return (super(), (this.stateType = T.STAR_LOOP_BACK), this);
    }
  },
  j = class extends lt {
    constructor() {
      return (
        super(),
        (this.stateType = T.STAR_LOOP_ENTRY),
        (this.loopBackState = null),
        (this.isPrecedenceDecision = null),
        this
      );
    }
  },
  Ut = class extends it {
    constructor() {
      return (super(), (this.stateType = T.PLUS_BLOCK_START), (this.loopBackState = null), this);
    }
  },
  Mt = class extends it {
    constructor() {
      return (super(), (this.stateType = T.STAR_BLOCK_START), this);
    }
  },
  ge = class extends it {
    constructor() {
      return (super(), (this.stateType = T.BLOCK_START), this);
    }
  },
  Kt = class extends g {
    constructor(t, e) {
      (super(t),
        (this.label_ = e),
        (this.label = this.makeLabel()),
        (this.serializationType = g.ATOM));
    }
    makeLabel() {
      let t = new v();
      return (t.addOne(this.label_), t);
    }
    matches(t, e, n) {
      return this.label_ === t;
    }
    toString() {
      return this.label_;
    }
  },
  en = class extends g {
    constructor(t, e, n) {
      (super(t),
        (this.serializationType = g.RANGE),
        (this.start = e),
        (this.stop = n),
        (this.label = this.makeLabel()));
    }
    makeLabel() {
      let t = new v();
      return (t.addRange(this.start, this.stop), t);
    }
    matches(t, e, n) {
      return t >= this.start && t <= this.stop;
    }
    toString() {
      return "'" + String.fromCharCode(this.start) + "'..'" + String.fromCharCode(this.stop) + "'";
    }
  },
  xe = class extends g {
    constructor(t, e, n, s) {
      (super(t),
        (this.serializationType = g.ACTION),
        (this.ruleIndex = e),
        (this.actionIndex = n === void 0 ? -1 : n),
        (this.isCtxDependent = s !== void 0 && s),
        (this.isEpsilon = !0));
    }
    matches(t, e, n) {
      return !1;
    }
    toString() {
      return 'action_' + this.ruleIndex + ':' + this.actionIndex;
    }
  },
  ht = class extends g {
    constructor(t, e) {
      (super(t),
        (this.serializationType = g.EPSILON),
        (this.isEpsilon = !0),
        (this.outermostPrecedenceReturn = e));
    }
    matches(t, e, n) {
      return !1;
    }
    toString() {
      return 'epsilon';
    }
  },
  Ee = class i extends L {
    constructor(t, e, n) {
      (super(),
        (this.ruleIndex = t === void 0 ? -1 : t),
        (this.predIndex = e === void 0 ? -1 : e),
        (this.isCtxDependent = n !== void 0 && n));
    }
    evaluate(t, e) {
      let n = this.isCtxDependent ? e : null;
      return t.sempred(n, this.ruleIndex, this.predIndex);
    }
    updateHashCode(t) {
      t.update(this.ruleIndex, this.predIndex, this.isCtxDependent);
    }
    equals(t) {
      return (
        this === t ||
        (t instanceof i &&
          this.ruleIndex === t.ruleIndex &&
          this.predIndex === t.predIndex &&
          this.isCtxDependent === t.isCtxDependent)
      );
    }
    toString() {
      return '{' + this.ruleIndex + ':' + this.predIndex + '}?';
    }
  };
L.NONE = new Ee();
var Te = class extends Vt {
    constructor(t, e, n, s) {
      (super(t),
        (this.serializationType = g.PREDICATE),
        (this.ruleIndex = e),
        (this.predIndex = n),
        (this.isCtxDependent = s),
        (this.isEpsilon = !0));
    }
    matches(t, e, n) {
      return !1;
    }
    getPredicate() {
      return new Ee(this.ruleIndex, this.predIndex, this.isCtxDependent);
    }
    toString() {
      return 'pred_' + this.ruleIndex + ':' + this.predIndex;
    }
  },
  Ae = class i extends L {
    constructor(t) {
      (super(), (this.precedence = t === void 0 ? 0 : t));
    }
    evaluate(t, e) {
      return t.precpred(e, this.precedence);
    }
    evalPrecedence(t, e) {
      return t.precpred(e, this.precedence) ? L.NONE : null;
    }
    compareTo(t) {
      return this.precedence - t.precedence;
    }
    updateHashCode(t) {
      t.update(this.precedence);
    }
    equals(t) {
      return this === t || (t instanceof i && this.precedence === t.precedence);
    }
    toString() {
      return '{' + this.precedence + '>=prec}?';
    }
  };
L.PrecedencePredicate = Ae;
var nn = class extends Vt {
    constructor(t, e) {
      (super(t),
        (this.serializationType = g.PRECEDENCE),
        (this.precedence = e),
        (this.isEpsilon = !0));
    }
    matches(t, e, n) {
      return !1;
    }
    getPredicate() {
      return new Ae(this.precedence);
    }
    toString() {
      return this.precedence + ' >= _p';
    }
  },
  ct = class {
    constructor(t) {
      (t === void 0 && (t = null),
        (this.readOnly = !1),
        (this.verifyATN = t === null || t.verifyATN),
        (this.generateRuleBypassTransitions = t !== null && t.generateRuleBypassTransitions));
    }
  };
((ct.defaultOptions = new ct()), (ct.defaultOptions.readOnly = !0));
var K = class {
    constructor(t) {
      ((this.actionType = t), (this.isPositionDependent = !1));
    }
    hashCode() {
      let t = new M();
      return (this.updateHashCode(t), t.finish());
    }
    updateHashCode(t) {
      t.update(this.actionType);
    }
    equals(t) {
      return this === t;
    }
  },
  qt = class extends K {
    constructor() {
      super(6);
    }
    execute(t) {
      t.skip();
    }
    toString() {
      return 'skip';
    }
  };
qt.INSTANCE = new qt();
var sn = class i extends K {
    constructor(t) {
      (super(0), (this.channel = t));
    }
    execute(t) {
      t._channel = this.channel;
    }
    updateHashCode(t) {
      t.update(this.actionType, this.channel);
    }
    equals(t) {
      return this === t || (t instanceof i && this.channel === t.channel);
    }
    toString() {
      return 'channel(' + this.channel + ')';
    }
  },
  rn = class i extends K {
    constructor(t, e) {
      (super(1), (this.ruleIndex = t), (this.actionIndex = e), (this.isPositionDependent = !0));
    }
    execute(t) {
      t.action(null, this.ruleIndex, this.actionIndex);
    }
    updateHashCode(t) {
      t.update(this.actionType, this.ruleIndex, this.actionIndex);
    }
    equals(t) {
      return (
        this === t ||
        (t instanceof i && this.ruleIndex === t.ruleIndex && this.actionIndex === t.actionIndex)
      );
    }
  },
  Yt = class extends K {
    constructor() {
      super(3);
    }
    execute(t) {
      t.more();
    }
    toString() {
      return 'more';
    }
  };
Yt.INSTANCE = new Yt();
var on = class i extends K {
    constructor(t) {
      (super(7), (this.type = t));
    }
    execute(t) {
      t.type = this.type;
    }
    updateHashCode(t) {
      t.update(this.actionType, this.type);
    }
    equals(t) {
      return this === t || (t instanceof i && this.type === t.type);
    }
    toString() {
      return 'type(' + this.type + ')';
    }
  },
  ln = class i extends K {
    constructor(t) {
      (super(5), (this.mode = t));
    }
    execute(t) {
      t.pushMode(this.mode);
    }
    updateHashCode(t) {
      t.update(this.actionType, this.mode);
    }
    equals(t) {
      return this === t || (t instanceof i && this.mode === t.mode);
    }
    toString() {
      return 'pushMode(' + this.mode + ')';
    }
  },
  Qt = class extends K {
    constructor() {
      super(4);
    }
    execute(t) {
      t.popMode();
    }
    toString() {
      return 'popMode';
    }
  };
Qt.INSTANCE = new Qt();
var an = class i extends K {
  constructor(t) {
    (super(2), (this.mode = t));
  }
  execute(t) {
    t.setMode(this.mode);
  }
  updateHashCode(t) {
    t.update(this.actionType, this.mode);
  }
  equals(t) {
    return this === t || (t instanceof i && this.mode === t.mode);
  }
  toString() {
    return 'mode(' + this.mode + ')';
  }
};
function he(i, t) {
  let e = [];
  return (
    (e[i - 1] = t),
    e.map(function (n) {
      return t;
    })
  );
}
var Xt = class {
    constructor(t) {
      (t == null && (t = ct.defaultOptions),
        (this.deserializationOptions = t),
        (this.stateFactories = null),
        (this.actionFactories = null));
    }
    deserialize(t) {
      let e = this.reset(t);
      (this.checkVersion(e), e && this.skipUUID());
      let n = this.readATN();
      (this.readStates(n, e), this.readRules(n, e), this.readModes(n));
      let s = [];
      return (
        this.readSets(n, s, this.readInt.bind(this)),
        e && this.readSets(n, s, this.readInt32.bind(this)),
        this.readEdges(n, s),
        this.readDecisions(n),
        this.readLexerActions(n, e),
        this.markPrecedenceDecisions(n),
        this.verifyATN(n),
        this.deserializationOptions.generateRuleBypassTransitions &&
          n.grammarType === 1 &&
          (this.generateRuleBypassTransitions(n), this.verifyATN(n)),
        n
      );
    }
    reset(t) {
      if ((t.charCodeAt ? t.charCodeAt(0) : t[0]) === 3) {
        let e = function (s) {
            let r = s.charCodeAt(0);
            return r > 1 ? r - 2 : r + 65534;
          },
          n = t.split('').map(e);
        return ((n[0] = t.charCodeAt(0)), (this.data = n), (this.pos = 0), !0);
      }
      return ((this.data = t), (this.pos = 0), !1);
    }
    skipUUID() {
      let t = 0;
      for (; t++ < 8; ) this.readInt();
    }
    checkVersion(t) {
      let e = this.readInt();
      if (!t && e !== 4) throw 'Could not deserialize ATN with version ' + e + ' (expected 4).';
    }
    readATN() {
      let t = this.readInt(),
        e = this.readInt();
      return new I(t, e);
    }
    readStates(t, e) {
      let n,
        s,
        r,
        o = [],
        l = [],
        h = this.readInt();
      for (let p = 0; p < h; p++) {
        let f = this.readInt();
        if (f === T.INVALID_TYPE) {
          t.addState(null);
          continue;
        }
        let N = this.readInt();
        e && N === 65535 && (N = -1);
        let S = this.stateFactory(f, N);
        if (f === T.LOOP_END) {
          let U = this.readInt();
          o.push([S, U]);
        } else if (S instanceof it) {
          let U = this.readInt();
          l.push([S, U]);
        }
        t.addState(S);
      }
      for (n = 0; n < o.length; n++) ((s = o[n]), (s[0].loopBackState = t.states[s[1]]));
      for (n = 0; n < l.length; n++) ((s = l[n]), (s[0].endState = t.states[s[1]]));
      let u = this.readInt();
      for (n = 0; n < u; n++) ((r = this.readInt()), (t.states[r].nonGreedy = !0));
      let c = this.readInt();
      for (n = 0; n < c; n++) ((r = this.readInt()), (t.states[r].isPrecedenceRule = !0));
    }
    readRules(t, e) {
      let n,
        s = this.readInt();
      for (
        t.grammarType === 0 && (t.ruleToTokenType = he(s, 0)), t.ruleToStartState = he(s, 0), n = 0;
        n < s;
        n++
      ) {
        let r = this.readInt();
        if (((t.ruleToStartState[n] = t.states[r]), t.grammarType === 0)) {
          let o = this.readInt();
          (e && o === 65535 && (o = d.EOF), (t.ruleToTokenType[n] = o));
        }
      }
      for (t.ruleToStopState = he(s, 0), n = 0; n < t.states.length; n++) {
        let r = t.states[n];
        r instanceof w &&
          ((t.ruleToStopState[r.ruleIndex] = r), (t.ruleToStartState[r.ruleIndex].stopState = r));
      }
    }
    readModes(t) {
      let e = this.readInt();
      for (let n = 0; n < e; n++) {
        let s = this.readInt();
        t.modeToStartState.push(t.states[s]);
      }
    }
    readSets(t, e, n) {
      let s = this.readInt();
      for (let r = 0; r < s; r++) {
        let o = new v();
        e.push(o);
        let l = this.readInt();
        this.readInt() !== 0 && o.addOne(-1);
        for (let h = 0; h < l; h++) {
          let u = n(),
            c = n();
          o.addRange(u, c);
        }
      }
    }
    readEdges(t, e) {
      let n,
        s,
        r,
        o,
        l,
        h = this.readInt();
      for (n = 0; n < h; n++) {
        let u = this.readInt(),
          c = this.readInt(),
          p = this.readInt(),
          f = this.readInt(),
          N = this.readInt(),
          S = this.readInt();
        ((o = this.edgeFactory(t, p, u, c, f, N, S, e)), t.states[u].addTransition(o));
      }
      for (n = 0; n < t.states.length; n++)
        for (r = t.states[n], s = 0; s < r.transitions.length; s++) {
          let u = r.transitions[s];
          if (!(u instanceof At)) continue;
          let c = -1;
          (t.ruleToStartState[u.target.ruleIndex].isPrecedenceRule &&
            u.precedence === 0 &&
            (c = u.target.ruleIndex),
            (o = new ht(u.followState, c)),
            t.ruleToStopState[u.target.ruleIndex].addTransition(o));
        }
      for (n = 0; n < t.states.length; n++) {
        if (((r = t.states[n]), r instanceof it)) {
          if (r.endState === null || r.endState.startState !== null) throw 'IllegalState';
          r.endState.startState = r;
        }
        if (r instanceof fe)
          for (s = 0; s < r.transitions.length; s++)
            ((l = r.transitions[s].target), l instanceof Ut && (l.loopBackState = r));
        else if (r instanceof vt)
          for (s = 0; s < r.transitions.length; s++)
            ((l = r.transitions[s].target), l instanceof j && (l.loopBackState = r));
      }
    }
    readDecisions(t) {
      let e = this.readInt();
      for (let n = 0; n < e; n++) {
        let s = this.readInt(),
          r = t.states[s];
        (t.decisionToState.push(r), (r.decision = n));
      }
    }
    readLexerActions(t, e) {
      if (t.grammarType === 0) {
        let n = this.readInt();
        t.lexerActions = he(n, null);
        for (let s = 0; s < n; s++) {
          let r = this.readInt(),
            o = this.readInt();
          e && o === 65535 && (o = -1);
          let l = this.readInt();
          (e && l === 65535 && (l = -1), (t.lexerActions[s] = this.lexerActionFactory(r, o, l)));
        }
      }
    }
    generateRuleBypassTransitions(t) {
      let e,
        n = t.ruleToStartState.length;
      for (e = 0; e < n; e++) t.ruleToTokenType[e] = t.maxTokenType + e + 1;
      for (e = 0; e < n; e++) this.generateRuleBypassTransition(t, e);
    }
    generateRuleBypassTransition(t, e) {
      let n,
        s,
        r = new ge();
      ((r.ruleIndex = e), t.addState(r));
      let o = new Ft();
      ((o.ruleIndex = e),
        t.addState(o),
        (r.endState = o),
        t.defineDecisionState(r),
        (o.startState = r));
      let l = null,
        h = null;
      if (t.ruleToStartState[e].isPrecedenceRule) {
        for (h = null, n = 0; n < t.states.length; n++)
          if (((s = t.states[n]), this.stateIsEndStateFor(s, e))) {
            ((h = s), (l = s.loopBackState.transitions[0]));
            break;
          }
        if (l === null)
          throw "Couldn't identify final state of the precedence rule prefix section.";
      } else h = t.ruleToStopState[e];
      for (n = 0; n < t.states.length; n++) {
        s = t.states[n];
        for (let f = 0; f < s.transitions.length; f++) {
          let N = s.transitions[f];
          N !== l && N.target === h && (N.target = o);
        }
      }
      let u = t.ruleToStartState[e],
        c = u.transitions.length;
      for (; c > 0; )
        (r.addTransition(u.transitions[c - 1]), (u.transitions = u.transitions.slice(-1)));
      (t.ruleToStartState[e].addTransition(new ht(r)), o.addTransition(new ht(h)));
      let p = new de();
      (t.addState(p), p.addTransition(new Kt(o, t.ruleToTokenType[e])), r.addTransition(new ht(p)));
    }
    stateIsEndStateFor(t, e) {
      if (t.ruleIndex !== e || !(t instanceof j)) return null;
      let n = t.transitions[t.transitions.length - 1].target;
      return n instanceof nt && n.epsilonOnlyTransitions && n.transitions[0].target instanceof w
        ? t
        : null;
    }
    markPrecedenceDecisions(t) {
      for (let e = 0; e < t.states.length; e++) {
        let n = t.states[e];
        if (n instanceof j && t.ruleToStartState[n.ruleIndex].isPrecedenceRule) {
          let s = n.transitions[n.transitions.length - 1].target;
          s instanceof nt &&
            s.epsilonOnlyTransitions &&
            s.transitions[0].target instanceof w &&
            (n.isPrecedenceDecision = !0);
        }
      }
    }
    verifyATN(t) {
      if (this.deserializationOptions.verifyATN)
        for (let e = 0; e < t.states.length; e++) {
          let n = t.states[e];
          if (n !== null)
            if (
              (this.checkCondition(n.epsilonOnlyTransitions || n.transitions.length <= 1),
              n instanceof Ut)
            )
              this.checkCondition(n.loopBackState !== null);
            else if (n instanceof j)
              if (
                (this.checkCondition(n.loopBackState !== null),
                this.checkCondition(n.transitions.length === 2),
                n.transitions[0].target instanceof Mt)
              )
                (this.checkCondition(n.transitions[1].target instanceof nt),
                  this.checkCondition(!n.nonGreedy));
              else {
                if (!(n.transitions[0].target instanceof nt)) throw 'IllegalState';
                (this.checkCondition(n.transitions[1].target instanceof Mt),
                  this.checkCondition(n.nonGreedy));
              }
            else
              n instanceof vt
                ? (this.checkCondition(n.transitions.length === 1),
                  this.checkCondition(n.transitions[0].target instanceof j))
                : n instanceof nt
                  ? this.checkCondition(n.loopBackState !== null)
                  : n instanceof pe
                    ? this.checkCondition(n.stopState !== null)
                    : n instanceof it
                      ? this.checkCondition(n.endState !== null)
                      : n instanceof Ft
                        ? this.checkCondition(n.startState !== null)
                        : n instanceof lt
                          ? this.checkCondition(n.transitions.length <= 1 || n.decision >= 0)
                          : this.checkCondition(n.transitions.length <= 1 || n instanceof w);
        }
    }
    checkCondition(t, e) {
      if (!t) throw (e == null && (e = 'IllegalState'), e);
    }
    readInt() {
      return this.data[this.pos++];
    }
    readInt32() {
      return this.readInt() | (this.readInt() << 16);
    }
    edgeFactory(t, e, n, s, r, o, l, h) {
      let u = t.states[s];
      switch (e) {
        case g.EPSILON:
          return new ht(u);
        case g.RANGE:
          return new en(u, l !== 0 ? d.EOF : r, o);
        case g.RULE:
          return new At(t.states[r], o, l, u);
        case g.PREDICATE:
          return new Te(u, r, o, l !== 0);
        case g.PRECEDENCE:
          return new nn(u, r);
        case g.ATOM:
          return new Kt(u, l !== 0 ? d.EOF : r);
        case g.ACTION:
          return new xe(u, r, o, l !== 0);
        case g.SET:
          return new Bt(u, h[r]);
        case g.NOT_SET:
          return new Gt(u, h[r]);
        case g.WILDCARD:
          return new ue(u);
        default:
          throw 'The specified transition type: ' + e + ' is not valid.';
      }
    }
    stateFactory(t, e) {
      if (this.stateFactories === null) {
        let n = [];
        ((n[T.INVALID_TYPE] = null),
          (n[T.BASIC] = () => new de()),
          (n[T.RULE_START] = () => new pe()),
          (n[T.BLOCK_START] = () => new ge()),
          (n[T.PLUS_BLOCK_START] = () => new Ut()),
          (n[T.STAR_BLOCK_START] = () => new Mt()),
          (n[T.TOKEN_START] = () => new tn()),
          (n[T.RULE_STOP] = () => new w()),
          (n[T.BLOCK_END] = () => new Ft()),
          (n[T.STAR_LOOP_BACK] = () => new vt()),
          (n[T.STAR_LOOP_ENTRY] = () => new j()),
          (n[T.PLUS_LOOP_BACK] = () => new fe()),
          (n[T.LOOP_END] = () => new nt()),
          (this.stateFactories = n));
      }
      if (t > this.stateFactories.length || this.stateFactories[t] === null)
        throw 'The specified state type ' + t + ' is not valid.';
      {
        let n = this.stateFactories[t]();
        if (n !== null) return ((n.ruleIndex = e), n);
      }
    }
    lexerActionFactory(t, e, n) {
      if (this.actionFactories === null) {
        let s = [];
        ((s[0] = (r, o) => new sn(r)),
          (s[1] = (r, o) => new rn(r, o)),
          (s[2] = (r, o) => new an(r)),
          (s[3] = (r, o) => Yt.INSTANCE),
          (s[4] = (r, o) => Qt.INSTANCE),
          (s[5] = (r, o) => new ln(r)),
          (s[6] = (r, o) => qt.INSTANCE),
          (s[7] = (r, o) => new on(r)),
          (this.actionFactories = s));
      }
      if (t > this.actionFactories.length || this.actionFactories[t] === null)
        throw 'The specified lexer action type ' + t + ' is not valid.';
      return this.actionFactories[t](e, n);
    }
  },
  ft = class {
    syntaxError(t, e, n, s, r, o) {}
    reportAmbiguity(t, e, n, s, r, o, l) {}
    reportAttemptingFullContext(t, e, n, s, r, o) {}
    reportContextSensitivity(t, e, n, s, r, o) {}
  },
  Wt = class extends ft {
    constructor() {
      super();
    }
    syntaxError(t, e, n, s, r, o) {
      console.error('line ' + n + ':' + s + ' ' + r);
    }
  };
Wt.INSTANCE = new Wt();
var hn = class extends ft {
    constructor(t) {
      if ((super(), t === null)) throw 'delegates';
      return ((this.delegates = t), this);
    }
    syntaxError(t, e, n, s, r, o) {
      this.delegates.map((l) => l.syntaxError(t, e, n, s, r, o));
    }
    reportAmbiguity(t, e, n, s, r, o, l) {
      this.delegates.map((h) => h.reportAmbiguity(t, e, n, s, r, o, l));
    }
    reportAttemptingFullContext(t, e, n, s, r, o) {
      this.delegates.map((l) => l.reportAttemptingFullContext(t, e, n, s, r, o));
    }
    reportContextSensitivity(t, e, n, s, r, o) {
      this.delegates.map((l) => l.reportContextSensitivity(t, e, n, s, r, o));
    }
  },
  _t = class {
    constructor() {
      ((this._listeners = [Wt.INSTANCE]), (this._interp = null), (this._stateNumber = -1));
    }
    checkVersion(t) {
      let e = '4.13.2';
      e !== t && console.log('ANTLR runtime and generated code versions disagree: ' + e + '!=' + t);
    }
    addErrorListener(t) {
      this._listeners.push(t);
    }
    removeErrorListeners() {
      this._listeners = [];
    }
    getLiteralNames() {
      return Object.getPrototypeOf(this).constructor.literalNames || [];
    }
    getSymbolicNames() {
      return Object.getPrototypeOf(this).constructor.symbolicNames || [];
    }
    getTokenNames() {
      if (!this.tokenNames) {
        let t = this.getLiteralNames(),
          e = this.getSymbolicNames(),
          n = t.length > e.length ? t.length : e.length;
        this.tokenNames = [];
        for (let s = 0; s < n; s++) this.tokenNames[s] = t[s] || e[s] || '<INVALID';
      }
      return this.tokenNames;
    }
    getTokenTypeMap() {
      let t = this.getTokenNames();
      if (t === null) throw 'The current recognizer does not provide a list of token names.';
      let e = this.tokenTypeMapCache[t];
      return (
        e === void 0 &&
          ((e = t.reduce(function (n, s, r) {
            n[s] = r;
          })),
          (e.EOF = d.EOF),
          (this.tokenTypeMapCache[t] = e)),
        e
      );
    }
    getRuleIndexMap() {
      let t = this.ruleNames;
      if (t === null) throw 'The current recognizer does not provide a list of rule names.';
      let e = this.ruleIndexMapCache[t];
      return (
        e === void 0 &&
          ((e = t.reduce(function (n, s, r) {
            n[s] = r;
          })),
          (this.ruleIndexMapCache[t] = e)),
        e
      );
    }
    getTokenType(t) {
      let e = this.getTokenTypeMap()[t];
      return e !== void 0 ? e : d.INVALID_TYPE;
    }
    getErrorHeader(t) {
      return 'line ' + t.getOffendingToken().line + ':' + t.getOffendingToken().column;
    }
    getTokenErrorDisplay(t) {
      if (t === null) return '<no token>';
      let e = t.text;
      return (
        e === null && (e = t.type === d.EOF ? '<EOF>' : '<' + t.type + '>'),
        (e = e
          .replace(
            `
`,
            '\\n'
          )
          .replace('\r', '\\r')
          .replace('	', '\\t')),
        "'" + e + "'"
      );
    }
    getErrorListenerDispatch() {
      return (
        console.warn('Calling deprecated method in Recognizer class: getErrorListenerDispatch()'),
        this.getErrorListener()
      );
    }
    getErrorListener() {
      return new hn(this._listeners);
    }
    sempred(t, e, n) {
      return !0;
    }
    precpred(t, e) {
      return !0;
    }
    get atn() {
      return this._interp.atn;
    }
    get state() {
      return this._stateNumber;
    }
    set state(t) {
      this._stateNumber = t;
    }
  };
((_t.tokenTypeMapCache = {}), (_t.ruleIndexMapCache = {}));
var gt = class i extends d {
  constructor(t, e, n, s, r) {
    (super(),
      (this.source = t !== void 0 ? t : i.EMPTY_SOURCE),
      (this.type = e !== void 0 ? e : null),
      (this.channel = n !== void 0 ? n : d.DEFAULT_CHANNEL),
      (this.start = s !== void 0 ? s : -1),
      (this.stop = r !== void 0 ? r : -1),
      (this.tokenIndex = -1),
      this.source[0] !== null
        ? ((this.line = t[0].line), (this.column = t[0].column))
        : (this.column = -1));
  }
  clone() {
    let t = new i(this.source, this.type, this.channel, this.start, this.stop);
    return (
      (t.tokenIndex = this.tokenIndex),
      (t.line = this.line),
      (t.column = this.column),
      (t.text = this.text),
      t
    );
  }
  cloneWithType(t) {
    let e = new i(this.source, t, this.channel, this.start, this.stop);
    return (
      (e.tokenIndex = this.tokenIndex),
      (e.line = this.line),
      (e.column = this.column),
      t === d.EOF && (e.text = ''),
      e
    );
  }
  toString() {
    let t = this.text;
    return (
      (t =
        t !== null
          ? t.replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t')
          : '<no text>'),
      '[@' +
        this.tokenIndex +
        ',' +
        this.start +
        ':' +
        this.stop +
        "='" +
        t +
        "',<" +
        this.type +
        '>' +
        (this.channel > 0 ? ',channel=' + this.channel : '') +
        ',' +
        this.line +
        ':' +
        this.column +
        ']'
    );
  }
  get text() {
    if (this._text !== null) return this._text;
    let t = this.getInputStream();
    if (t === null) return null;
    let e = t.size;
    return this.start < e && this.stop < e ? t.getText(this.start, this.stop) : '<EOF>';
  }
  set text(t) {
    this._text = t;
  }
};
gt.EMPTY_SOURCE = [null, null];
var un = class {},
  jt = class extends un {
    constructor(t) {
      (super(), (this.copyText = t !== void 0 && t));
    }
    create(t, e, n, s, r, o, l, h) {
      let u = new gt(t, e, s, r, o);
      return (
        (u.line = l),
        (u.column = h),
        n !== null ? (u.text = n) : this.copyText && t[1] !== null && (u.text = t[1].getText(r, o)),
        u
      );
    }
    createThin(t, e) {
      let n = new gt(null, t);
      return ((n.text = e), n);
    }
  };
jt.DEFAULT = new jt();
var et = class i extends Error {
    constructor(t) {
      (super(t.message),
        Error.captureStackTrace && Error.captureStackTrace(this, i),
        (this.message = t.message),
        (this.recognizer = t.recognizer),
        (this.input = t.input),
        (this.ctx = t.ctx),
        (this.offendingToken = null),
        (this.offendingState = -1),
        this.recognizer !== null && (this.offendingState = this.recognizer.state));
    }
    getExpectedTokens() {
      return this.recognizer !== null
        ? this.recognizer.atn.getExpectedTokens(this.offendingState, this.ctx)
        : null;
    }
    toString() {
      return this.message;
    }
  },
  $t = class extends et {
    constructor(t, e, n, s) {
      (super({ message: '', recognizer: t, input: e, ctx: null }),
        (this.startIndex = n),
        (this.deadEndConfigs = s));
    }
    toString() {
      let t = '';
      return (
        this.startIndex >= 0 &&
          this.startIndex < this.input.size &&
          (t = this.input.getText(new C(this.startIndex, this.startIndex))),
        'LexerNoViableAltException' + t
      );
    }
  },
  k = class i extends _t {
    constructor(t) {
      (super(),
        (this._input = t),
        (this._factory = jt.DEFAULT),
        (this._tokenFactorySourcePair = [this, t]),
        (this._interp = null),
        (this._token = null),
        (this._tokenStartCharIndex = -1),
        (this._tokenStartLine = -1),
        (this._tokenStartColumn = -1),
        (this._hitEOF = !1),
        (this._channel = d.DEFAULT_CHANNEL),
        (this._type = d.INVALID_TYPE),
        (this._modeStack = []),
        (this._mode = i.DEFAULT_MODE),
        (this._text = null));
    }
    reset() {
      (this._input !== null && this._input.seek(0),
        (this._token = null),
        (this._type = d.INVALID_TYPE),
        (this._channel = d.DEFAULT_CHANNEL),
        (this._tokenStartCharIndex = -1),
        (this._tokenStartColumn = -1),
        (this._tokenStartLine = -1),
        (this._text = null),
        (this._hitEOF = !1),
        (this._mode = i.DEFAULT_MODE),
        (this._modeStack = []),
        this._interp.reset());
    }
    nextToken() {
      if (this._input === null) throw 'nextToken requires a non-null input stream.';
      let t = this._input.mark();
      try {
        for (;;) {
          if (this._hitEOF) return (this.emitEOF(), this._token);
          ((this._token = null),
            (this._channel = d.DEFAULT_CHANNEL),
            (this._tokenStartCharIndex = this._input.index),
            (this._tokenStartColumn = this._interp.column),
            (this._tokenStartLine = this._interp.line),
            (this._text = null));
          let e = !1;
          for (;;) {
            this._type = d.INVALID_TYPE;
            let n = i.SKIP;
            try {
              n = this._interp.match(this._input, this._mode);
            } catch (s) {
              if (!(s instanceof et)) throw (console.log(s.stack), s);
              (this.notifyListeners(s), this.recover(s));
            }
            if (
              (this._input.LA(1) === d.EOF && (this._hitEOF = !0),
              this._type === d.INVALID_TYPE && (this._type = n),
              this._type === i.SKIP)
            ) {
              e = !0;
              break;
            }
            if (this._type !== i.MORE) break;
          }
          if (!e) return (this._token === null && this.emit(), this._token);
        }
      } finally {
        this._input.release(t);
      }
    }
    skip() {
      this._type = i.SKIP;
    }
    more() {
      this._type = i.MORE;
    }
    mode(t) {
      (console.warn('Calling deprecated method in Lexer class: mode(...)'), this.setMode(t));
    }
    setMode(t) {
      this._mode = t;
    }
    getMode() {
      return this._mode;
    }
    getModeStack() {
      return this._modeStack;
    }
    pushMode(t) {
      (this._interp.debug && console.log('pushMode ' + t),
        this._modeStack.push(this._mode),
        this.setMode(t));
    }
    popMode() {
      if (this._modeStack.length === 0) throw 'Empty Stack';
      return (
        this._interp.debug && console.log('popMode back to ' + this._modeStack.slice(0, -1)),
        this.setMode(this._modeStack.pop()),
        this._mode
      );
    }
    emitToken(t) {
      this._token = t;
    }
    emit() {
      let t = this._factory.create(
        this._tokenFactorySourcePair,
        this._type,
        this._text,
        this._channel,
        this._tokenStartCharIndex,
        this.getCharIndex() - 1,
        this._tokenStartLine,
        this._tokenStartColumn
      );
      return (this.emitToken(t), t);
    }
    emitEOF() {
      let t = this.column,
        e = this.line,
        n = this._factory.create(
          this._tokenFactorySourcePair,
          d.EOF,
          null,
          d.DEFAULT_CHANNEL,
          this._input.index,
          this._input.index - 1,
          e,
          t
        );
      return (this.emitToken(n), n);
    }
    getCharIndex() {
      return this._input.index;
    }
    getAllTokens() {
      let t = [],
        e = this.nextToken();
      for (; e.type !== d.EOF; ) (t.push(e), (e = this.nextToken()));
      return t;
    }
    notifyListeners(t) {
      let e = this._tokenStartCharIndex,
        n = this._input.index,
        s = this._input.getText(e, n),
        r = "token recognition error at: '" + this.getErrorDisplay(s) + "'";
      this.getErrorListener().syntaxError(
        this,
        null,
        this._tokenStartLine,
        this._tokenStartColumn,
        r,
        t
      );
    }
    getErrorDisplay(t) {
      let e = [];
      for (let n = 0; n < t.length; n++) e.push(t[n]);
      return e.join('');
    }
    getErrorDisplayForChar(t) {
      return t.charCodeAt(0) === d.EOF
        ? '<EOF>'
        : t ===
            `
`
          ? '\\n'
          : t === '	'
            ? '\\t'
            : t === '\r'
              ? '\\r'
              : t;
    }
    getCharErrorDisplay(t) {
      return "'" + this.getErrorDisplayForChar(t) + "'";
    }
    recover(t) {
      this._input.LA(1) !== d.EOF &&
        (t instanceof $t ? this._interp.consume(this._input) : this._input.consume());
    }
    get inputStream() {
      return this._input;
    }
    set inputStream(t) {
      ((this._input = null),
        (this._tokenFactorySourcePair = [this, this._input]),
        this.reset(),
        (this._input = t),
        (this._tokenFactorySourcePair = [this, this._input]));
    }
    get sourceName() {
      return this._input.sourceName;
    }
    get type() {
      return this._type;
    }
    set type(t) {
      this._type = t;
    }
    get line() {
      return this._interp.line;
    }
    set line(t) {
      this._interp.line = t;
    }
    get column() {
      return this._interp.column;
    }
    set column(t) {
      this._interp.column = t;
    }
    get text() {
      return this._text !== null ? this._text : this._interp.getText(this._input);
    }
    set text(t) {
      this._text = t;
    }
  };
function Bn(i) {
  return i.hashCodeForConfigSet();
}
function Gn(i, t) {
  return i === t || (i !== null && t !== null && i.equalsForConfigSet(t));
}
((k.DEFAULT_MODE = 0),
  (k.MORE = -2),
  (k.SKIP = -3),
  (k.DEFAULT_TOKEN_CHANNEL = d.DEFAULT_CHANNEL),
  (k.HIDDEN = d.HIDDEN_CHANNEL),
  (k.MIN_CHAR_VALUE = 0),
  (k.MAX_CHAR_VALUE = 1114111));
var P = class i {
    constructor(t) {
      ((this.configLookup = new D(Bn, Gn)),
        (this.fullCtx = t === void 0 || t),
        (this.readOnly = !1),
        (this.configs = []),
        (this.uniqueAlt = 0),
        (this.conflictingAlts = null),
        (this.hasSemanticContext = !1),
        (this.dipsIntoOuterContext = !1),
        (this.cachedHashCode = -1));
    }
    add(t, e) {
      if ((e === void 0 && (e = null), this.readOnly)) throw 'This set is readonly';
      (t.semanticContext !== L.NONE && (this.hasSemanticContext = !0),
        t.reachesIntoOuterContext > 0 && (this.dipsIntoOuterContext = !0));
      let n = this.configLookup.getOrAdd(t);
      if (n === t) return ((this.cachedHashCode = -1), this.configs.push(t), !0);
      let s = !this.fullCtx,
        r = Ze(n.context, t.context, s, e);
      return (
        (n.reachesIntoOuterContext = Math.max(
          n.reachesIntoOuterContext,
          t.reachesIntoOuterContext
        )),
        t.precedenceFilterSuppressed && (n.precedenceFilterSuppressed = !0),
        (n.context = r),
        !0
      );
    }
    getStates() {
      let t = new D();
      for (let e = 0; e < this.configs.length; e++) t.add(this.configs[e].state);
      return t;
    }
    getPredicates() {
      let t = [];
      for (let e = 0; e < this.configs.length; e++) {
        let n = this.configs[e].semanticContext;
        n !== L.NONE && t.push(n.semanticContext);
      }
      return t;
    }
    optimizeConfigs(t) {
      if (this.readOnly) throw 'This set is readonly';
      if (this.configLookup.length !== 0)
        for (let e = 0; e < this.configs.length; e++) {
          let n = this.configs[e];
          n.context = t.getCachedContext(n.context);
        }
    }
    addAll(t) {
      for (let e = 0; e < t.length; e++) this.add(t[e]);
      return !1;
    }
    equals(t) {
      return (
        this === t ||
        (t instanceof i &&
          Tt(this.configs, t.configs) &&
          this.fullCtx === t.fullCtx &&
          this.uniqueAlt === t.uniqueAlt &&
          this.conflictingAlts === t.conflictingAlts &&
          this.hasSemanticContext === t.hasSemanticContext &&
          this.dipsIntoOuterContext === t.dipsIntoOuterContext)
      );
    }
    hashCode() {
      let t = new M();
      return (t.update(this.configs), t.finish());
    }
    updateHashCode(t) {
      this.readOnly
        ? (this.cachedHashCode === -1 && (this.cachedHashCode = this.hashCode()),
          t.update(this.cachedHashCode))
        : t.update(this.hashCode());
    }
    isEmpty() {
      return this.configs.length === 0;
    }
    contains(t) {
      if (this.configLookup === null) throw 'This method is not implemented for readonly sets.';
      return this.configLookup.contains(t);
    }
    containsFast(t) {
      if (this.configLookup === null) throw 'This method is not implemented for readonly sets.';
      return this.configLookup.containsFast(t);
    }
    clear() {
      if (this.readOnly) throw 'This set is readonly';
      ((this.configs = []), (this.cachedHashCode = -1), (this.configLookup = new D()));
    }
    setReadonly(t) {
      ((this.readOnly = t), t && (this.configLookup = null));
    }
    toString() {
      return (
        $(this.configs) +
        (this.hasSemanticContext ? ',hasSemanticContext=' + this.hasSemanticContext : '') +
        (this.uniqueAlt !== I.INVALID_ALT_NUMBER ? ',uniqueAlt=' + this.uniqueAlt : '') +
        (this.conflictingAlts !== null ? ',conflictingAlts=' + this.conflictingAlts : '') +
        (this.dipsIntoOuterContext ? ',dipsIntoOuterContext' : '')
      );
    }
    get items() {
      return this.configs;
    }
    get length() {
      return this.configs.length;
    }
  },
  J = class i {
    constructor(t, e) {
      return (
        t === null && (t = -1),
        e === null && (e = new P()),
        (this.stateNumber = t),
        (this.configs = e),
        (this.edges = null),
        (this.isAcceptState = !1),
        (this.prediction = 0),
        (this.lexerActionExecutor = null),
        (this.requiresFullContext = !1),
        (this.predicates = null),
        this
      );
    }
    getAltSet() {
      let t = new D();
      if (this.configs !== null)
        for (let e = 0; e < this.configs.length; e++) {
          let n = this.configs[e];
          t.add(n.alt);
        }
      return t.length === 0 ? null : t;
    }
    equals(t) {
      return this === t || (t instanceof i && this.configs.equals(t.configs));
    }
    toString() {
      let t = this.stateNumber + ':' + this.configs;
      return (
        this.isAcceptState &&
          ((t += '=>'), this.predicates !== null ? (t += this.predicates) : (t += this.prediction)),
        t
      );
    }
    hashCode() {
      let t = new M();
      return (t.update(this.configs), t.finish());
    }
  },
  G = class {
    constructor(t, e) {
      return ((this.atn = t), (this.sharedContextCache = e), this);
    }
    getCachedContext(t) {
      if (this.sharedContextCache === null) return t;
      let e = new pt();
      return kn(t, this.sharedContextCache, e);
    }
  };
G.ERROR = new J(2147483647, new P());
var me = class extends P {
    constructor() {
      (super(), (this.configLookup = new D()));
    }
  },
  B = class i extends y {
    constructor(t, e) {
      super(t, e);
      let n = t.lexerActionExecutor || null;
      return (
        (this.lexerActionExecutor = n || (e !== null ? e.lexerActionExecutor : null)),
        (this.passedThroughNonGreedyDecision =
          e !== null && this.checkNonGreedyDecision(e, this.state)),
        (this.hashCodeForConfigSet = i.prototype.hashCode),
        (this.equalsForConfigSet = i.prototype.equals),
        this
      );
    }
    updateHashCode(t) {
      t.update(
        this.state.stateNumber,
        this.alt,
        this.context,
        this.semanticContext,
        this.passedThroughNonGreedyDecision,
        this.lexerActionExecutor
      );
    }
    equals(t) {
      return (
        this === t ||
        (t instanceof i &&
          this.passedThroughNonGreedyDecision === t.passedThroughNonGreedyDecision &&
          (this.lexerActionExecutor
            ? this.lexerActionExecutor.equals(t.lexerActionExecutor)
            : !t.lexerActionExecutor) &&
          super.equals(t))
      );
    }
    checkNonGreedyDecision(t, e) {
      return t.passedThroughNonGreedyDecision || (e instanceof lt && e.nonGreedy);
    }
  },
  Ht = class i extends K {
    constructor(t, e) {
      (super(e.actionType), (this.offset = t), (this.action = e), (this.isPositionDependent = !0));
    }
    execute(t) {
      this.action.execute(t);
    }
    updateHashCode(t) {
      t.update(this.actionType, this.offset, this.action);
    }
    equals(t) {
      return this === t || (t instanceof i && this.offset === t.offset && this.action === t.action);
    }
  },
  cn = class i {
    constructor(t) {
      return (
        (this.lexerActions = t === null ? [] : t),
        (this.cachedHashCode = M.hashStuff(t)),
        this
      );
    }
    fixOffsetBeforeMatch(t) {
      let e = null;
      for (let n = 0; n < this.lexerActions.length; n++)
        !this.lexerActions[n].isPositionDependent ||
          this.lexerActions[n] instanceof Ht ||
          (e === null && (e = this.lexerActions.concat([])),
          (e[n] = new Ht(t, this.lexerActions[n])));
      return e === null ? this : new i(e);
    }
    execute(t, e, n) {
      let s = !1,
        r = e.index;
      try {
        for (let o = 0; o < this.lexerActions.length; o++) {
          let l = this.lexerActions[o];
          if (l instanceof Ht) {
            let h = l.offset;
            (e.seek(n + h), (l = l.action), (s = n + h !== r));
          } else l.isPositionDependent && (e.seek(r), (s = !1));
          l.execute(t);
        }
      } finally {
        s && e.seek(r);
      }
    }
    hashCode() {
      return this.cachedHashCode;
    }
    updateHashCode(t) {
      t.update(this.cachedHashCode);
    }
    equals(t) {
      if (this === t) return !0;
      if (t instanceof i) {
        if (
          this.cachedHashCode != t.cachedHashCode ||
          this.lexerActions.length != t.lexerActions.length
        )
          return !1;
        {
          let e = this.lexerActions.length;
          for (let n = 0; n < e; ++n)
            if (!this.lexerActions[n].equals(t.lexerActions[n])) return !1;
          return !0;
        }
      }
      return !1;
    }
    static append(t, e) {
      if (t === null) return new i([e]);
      let n = t.lexerActions.concat([e]);
      return new i(n);
    }
  };
function _n(i) {
  ((i.index = -1), (i.line = 0), (i.column = -1), (i.dfaState = null));
}
var dn = class {
    constructor() {
      _n(this);
    }
    reset() {
      _n(this);
    }
  },
  rt = class i extends G {
    constructor(t, e, n, s) {
      (super(e, s),
        (this.decisionToDFA = n),
        (this.recog = t),
        (this.startIndex = -1),
        (this.line = 1),
        (this.column = 0),
        (this.mode = k.DEFAULT_MODE),
        (this.prevAccept = new dn()));
    }
    copyState(t) {
      ((this.column = t.column),
        (this.line = t.line),
        (this.mode = t.mode),
        (this.startIndex = t.startIndex));
    }
    match(t, e) {
      this.mode = e;
      let n = t.mark();
      try {
        ((this.startIndex = t.index), this.prevAccept.reset());
        let s = this.decisionToDFA[e];
        return s.s0 === null ? this.matchATN(t) : this.execATN(t, s.s0);
      } finally {
        t.release(n);
      }
    }
    reset() {
      (this.prevAccept.reset(),
        (this.startIndex = -1),
        (this.line = 1),
        (this.column = 0),
        (this.mode = k.DEFAULT_MODE));
    }
    matchATN(t) {
      let e = this.atn.modeToStartState[this.mode];
      i.debug && console.log('matchATN mode ' + this.mode + ' start: ' + e);
      let n = this.mode,
        s = this.computeStartState(t, e),
        r = s.hasSemanticContext;
      s.hasSemanticContext = !1;
      let o = this.addDFAState(s);
      r || (this.decisionToDFA[this.mode].s0 = o);
      let l = this.execATN(t, o);
      return (
        i.debug && console.log('DFA after matchATN: ' + this.decisionToDFA[n].toLexerString()),
        l
      );
    }
    execATN(t, e) {
      (i.debug && console.log('start state closure=' + e.configs),
        e.isAcceptState && this.captureSimState(this.prevAccept, t, e));
      let n = t.LA(1),
        s = e;
      for (;;) {
        i.debug && console.log('execATN loop starting closure: ' + s.configs);
        let r = this.getExistingTargetState(s, n);
        if (
          (r === null && (r = this.computeTargetState(t, s, n)),
          r === G.ERROR ||
            (n !== d.EOF && this.consume(t),
            r.isAcceptState && (this.captureSimState(this.prevAccept, t, r), n === d.EOF)))
        )
          break;
        ((n = t.LA(1)), (s = r));
      }
      return this.failOrAccept(this.prevAccept, t, s.configs, n);
    }
    getExistingTargetState(t, e) {
      if (t.edges === null || e < i.MIN_DFA_EDGE || e > i.MAX_DFA_EDGE) return null;
      let n = t.edges[e - i.MIN_DFA_EDGE];
      return (
        n === void 0 && (n = null),
        i.debug &&
          n !== null &&
          console.log('reuse state ' + t.stateNumber + ' edge to ' + n.stateNumber),
        n
      );
    }
    computeTargetState(t, e, n) {
      let s = new me();
      return (
        this.getReachableConfigSet(t, e.configs, s, n),
        s.items.length === 0
          ? (s.hasSemanticContext || this.addDFAEdge(e, n, G.ERROR), G.ERROR)
          : this.addDFAEdge(e, n, null, s)
      );
    }
    failOrAccept(t, e, n, s) {
      if (this.prevAccept.dfaState !== null) {
        let r = t.dfaState.lexerActionExecutor;
        return (
          this.accept(e, r, this.startIndex, t.index, t.line, t.column),
          t.dfaState.prediction
        );
      }
      if (s === d.EOF && e.index === this.startIndex) return d.EOF;
      throw new $t(this.recog, e, this.startIndex, n);
    }
    getReachableConfigSet(t, e, n, s) {
      let r = I.INVALID_ALT_NUMBER;
      for (let o = 0; o < e.items.length; o++) {
        let l = e.items[o],
          h = l.alt === r;
        if (!h || !l.passedThroughNonGreedyDecision) {
          i.debug &&
            console.log(
              `testing %s at %s
`,
              this.getTokenName(s),
              l.toString(this.recog, !0)
            );
          for (let u = 0; u < l.state.transitions.length; u++) {
            let c = l.state.transitions[u],
              p = this.getReachableTarget(c, s);
            if (p !== null) {
              let f = l.lexerActionExecutor;
              f !== null && (f = f.fixOffsetBeforeMatch(t.index - this.startIndex));
              let N = s === d.EOF,
                S = new B({ state: p, lexerActionExecutor: f }, l);
              this.closure(t, S, n, h, !0, N) && (r = l.alt);
            }
          }
        }
      }
    }
    accept(t, e, n, s, r, o) {
      (i.debug &&
        console.log(
          `ACTION %s
`,
          e
        ),
        t.seek(s),
        (this.line = r),
        (this.column = o),
        e !== null && this.recog !== null && e.execute(this.recog, t, n));
    }
    getReachableTarget(t, e) {
      return t.matches(e, 0, k.MAX_CHAR_VALUE) ? t.target : null;
    }
    computeStartState(t, e) {
      let n = _.EMPTY,
        s = new me();
      for (let r = 0; r < e.transitions.length; r++) {
        let o = e.transitions[r].target,
          l = new B({ state: o, alt: r + 1, context: n }, null);
        this.closure(t, l, s, !1, !1, !1);
      }
      return s;
    }
    closure(t, e, n, s, r, o) {
      let l = null;
      if (
        (i.debug && console.log('closure(' + e.toString(this.recog, !0) + ')'),
        e.state instanceof w)
      ) {
        if (
          (i.debug &&
            (this.recog !== null
              ? console.log(
                  `closure at %s rule stop %s
`,
                  this.recog.ruleNames[e.state.ruleIndex],
                  e
                )
              : console.log(
                  `closure at rule stop %s
`,
                  e
                )),
          e.context === null || e.context.hasEmptyPath())
        ) {
          if (e.context === null || e.context.isEmpty()) return (n.add(e), !0);
          (n.add(new B({ state: e.state, context: _.EMPTY }, e)), (s = !0));
        }
        if (e.context !== null && !e.context.isEmpty()) {
          for (let h = 0; h < e.context.length; h++)
            if (e.context.getReturnState(h) !== _.EMPTY_RETURN_STATE) {
              let u = e.context.getParent(h),
                c = this.atn.states[e.context.getReturnState(h)];
              ((l = new B({ state: c, context: u }, e)), (s = this.closure(t, l, n, s, r, o)));
            }
        }
        return s;
      }
      e.state.epsilonOnlyTransitions || (s && e.passedThroughNonGreedyDecision) || n.add(e);
      for (let h = 0; h < e.state.transitions.length; h++) {
        let u = e.state.transitions[h];
        ((l = this.getEpsilonTarget(t, e, u, n, r, o)),
          l !== null && (s = this.closure(t, l, n, s, r, o)));
      }
      return s;
    }
    getEpsilonTarget(t, e, n, s, r, o) {
      let l = null;
      if (n.serializationType === g.RULE) {
        let h = F.create(e.context, n.followState.stateNumber);
        l = new B({ state: n.target, context: h }, e);
      } else {
        if (n.serializationType === g.PRECEDENCE)
          throw 'Precedence predicates are not supported in lexers.';
        if (n.serializationType === g.PREDICATE)
          (i.debug && console.log('EVAL rule ' + n.ruleIndex + ':' + n.predIndex),
            (s.hasSemanticContext = !0),
            this.evaluatePredicate(t, n.ruleIndex, n.predIndex, r) &&
              (l = new B({ state: n.target }, e)));
        else if (n.serializationType === g.ACTION)
          if (e.context === null || e.context.hasEmptyPath()) {
            let h = cn.append(e.lexerActionExecutor, this.atn.lexerActions[n.actionIndex]);
            l = new B({ state: n.target, lexerActionExecutor: h }, e);
          } else l = new B({ state: n.target }, e);
        else
          n.serializationType === g.EPSILON
            ? (l = new B({ state: n.target }, e))
            : (n.serializationType !== g.ATOM &&
                n.serializationType !== g.RANGE &&
                n.serializationType !== g.SET) ||
              (o && n.matches(d.EOF, 0, k.MAX_CHAR_VALUE) && (l = new B({ state: n.target }, e)));
      }
      return l;
    }
    evaluatePredicate(t, e, n, s) {
      if (this.recog === null) return !0;
      if (!s) return this.recog.sempred(null, e, n);
      let r = this.column,
        o = this.line,
        l = t.index,
        h = t.mark();
      try {
        return (this.consume(t), this.recog.sempred(null, e, n));
      } finally {
        ((this.column = r), (this.line = o), t.seek(l), t.release(h));
      }
    }
    captureSimState(t, e, n) {
      ((t.index = e.index), (t.line = this.line), (t.column = this.column), (t.dfaState = n));
    }
    addDFAEdge(t, e, n, s) {
      if ((n === void 0 && (n = null), s === void 0 && (s = null), n === null && s !== null)) {
        let r = s.hasSemanticContext;
        if (((s.hasSemanticContext = !1), (n = this.addDFAState(s)), r)) return n;
      }
      return (
        e < i.MIN_DFA_EDGE ||
          e > i.MAX_DFA_EDGE ||
          (i.debug && console.log('EDGE ' + t + ' -> ' + n + ' upon ' + e),
          t.edges === null && (t.edges = []),
          (t.edges[e - i.MIN_DFA_EDGE] = n)),
        n
      );
    }
    addDFAState(t) {
      let e = new J(null, t),
        n = null;
      for (let l = 0; l < t.items.length; l++) {
        let h = t.items[l];
        if (h.state instanceof w) {
          n = h;
          break;
        }
      }
      n !== null &&
        ((e.isAcceptState = !0),
        (e.lexerActionExecutor = n.lexerActionExecutor),
        (e.prediction = this.atn.ruleToTokenType[n.state.ruleIndex]));
      let s = this.decisionToDFA[this.mode],
        r = s.states.get(e);
      if (r !== null) return r;
      let o = e;
      return (
        (o.stateNumber = s.states.length),
        t.setReadonly(!0),
        (o.configs = t),
        s.states.add(o),
        o
      );
    }
    getDFA(t) {
      return this.decisionToDFA[t];
    }
    getText(t) {
      return t.getText(this.startIndex, t.index - 1);
    }
    consume(t) {
      (t.LA(1) === 10 ? ((this.line += 1), (this.column = 0)) : (this.column += 1), t.consume());
    }
    getTokenName(t) {
      return t === -1 ? 'EOF' : "'" + String.fromCharCode(t) + "'";
    }
  };
((rt.debug = !1), (rt.dfa_debug = !1), (rt.MIN_DFA_EDGE = 0), (rt.MAX_DFA_EDGE = 127));
var Se = class {
    constructor(t, e) {
      ((this.alt = e), (this.pred = t));
    }
    toString() {
      return '(' + this.pred + ', ' + this.alt + ')';
    }
  },
  pn = class {
    constructor() {
      this.data = {};
    }
    get(t) {
      return this.data['k-' + t] || null;
    }
    set(t, e) {
      this.data['k-' + t] = e;
    }
    values() {
      return Object.keys(this.data)
        .filter((t) => t.startsWith('k-'))
        .map((t) => this.data[t], this);
    }
  },
  q = {
    SLL: 0,
    LL: 1,
    LL_EXACT_AMBIG_DETECTION: 2,
    hasSLLConflictTerminatingPrediction: function (i, t) {
      if (q.allConfigsInRuleStopStates(t)) return !0;
      if (i === q.SLL && t.hasSemanticContext) {
        let n = new P();
        for (let s = 0; s < t.items.length; s++) {
          let r = t.items[s];
          ((r = new y({ semanticContext: L.NONE }, r)), n.add(r));
        }
        t = n;
      }
      let e = q.getConflictingAltSubsets(t);
      return q.hasConflictingAltSet(e) && !q.hasStateAssociatedWithOneAlt(t);
    },
    hasConfigInRuleStopState: function (i) {
      for (let t = 0; t < i.items.length; t++) if (i.items[t].state instanceof w) return !0;
      return !1;
    },
    allConfigsInRuleStopStates: function (i) {
      for (let t = 0; t < i.items.length; t++) if (!(i.items[t].state instanceof w)) return !1;
      return !0;
    },
    resolvesToJustOneViableAlt: function (i) {
      return q.getSingleViableAlt(i);
    },
    allSubsetsConflict: function (i) {
      return !q.hasNonConflictingAltSet(i);
    },
    hasNonConflictingAltSet: function (i) {
      for (let t = 0; t < i.length; t++) if (i[t].length === 1) return !0;
      return !1;
    },
    hasConflictingAltSet: function (i) {
      for (let t = 0; t < i.length; t++) if (i[t].length > 1) return !0;
      return !1;
    },
    allSubsetsEqual: function (i) {
      let t = null;
      for (let e = 0; e < i.length; e++) {
        let n = i[e];
        if (t === null) t = n;
        else if (n !== t) return !1;
      }
      return !0;
    },
    getUniqueAlt: function (i) {
      let t = q.getAlts(i);
      return t.length === 1 ? t.minValue() : I.INVALID_ALT_NUMBER;
    },
    getAlts: function (i) {
      let t = new Q();
      return (
        i.map(function (e) {
          t.or(e);
        }),
        t
      );
    },
    getConflictingAltSubsets: function (i) {
      let t = new pt();
      return (
        (t.hashFunction = function (e) {
          M.hashStuff(e.state.stateNumber, e.context);
        }),
        (t.equalsFunction = function (e, n) {
          return e.state.stateNumber === n.state.stateNumber && e.context.equals(n.context);
        }),
        i.items.map(function (e) {
          let n = t.get(e);
          (n === null && ((n = new Q()), t.set(e, n)), n.set(e.alt));
        }),
        t.getValues()
      );
    },
    getStateToAltMap: function (i) {
      let t = new pn();
      return (
        i.items.map(function (e) {
          let n = t.get(e.state);
          (n === null && ((n = new Q()), t.set(e.state, n)), n.set(e.alt));
        }),
        t
      );
    },
    hasStateAssociatedWithOneAlt: function (i) {
      let t = q.getStateToAltMap(i).values();
      for (let e = 0; e < t.length; e++) if (t[e].length === 1) return !0;
      return !1;
    },
    getSingleViableAlt: function (i) {
      let t = null;
      for (let e = 0; e < i.length; e++) {
        let n = i[e].minValue();
        if (t === null) t = n;
        else if (t !== n) return I.INVALID_ALT_NUMBER;
      }
      return t;
    },
  },
  O = q,
  Ct = class extends et {
    constructor(t, e, n, s, r, o) {
      ((o = o || t._ctx),
        (s = s || t.getCurrentToken()),
        (n = n || t.getCurrentToken()),
        (e = e || t.getInputStream()),
        super({ message: '', recognizer: t, input: e, ctx: o }),
        (this.deadEndConfigs = r),
        (this.startToken = n),
        (this.offendingToken = s));
    }
  },
  fn = class {
    constructor(t) {
      ((this.defaultMapCtor = t || pt), (this.cacheMap = new this.defaultMapCtor()));
    }
    get(t, e) {
      let n = this.cacheMap.get(t) || null;
      return n === null ? null : n.get(e) || null;
    }
    set(t, e, n) {
      let s = this.cacheMap.get(t) || null;
      (s === null && ((s = new this.defaultMapCtor()), this.cacheMap.set(t, s)), s.set(e, n));
    }
  },
  _e = class extends G {
    constructor(t, e, n, s) {
      (super(e, s),
        (this.parser = t),
        (this.decisionToDFA = n),
        (this.predictionMode = O.LL),
        (this._input = null),
        (this._startIndex = 0),
        (this._outerContext = null),
        (this._dfa = null),
        (this.mergeCache = null),
        (this.debug = !1),
        (this.debug_closure = !1),
        (this.debug_add = !1),
        (this.trace_atn_sim = !1),
        (this.dfa_debug = !1),
        (this.retry_debug = !1));
    }
    reset() {}
    adaptivePredict(t, e, n) {
      ((this.debug || this.trace_atn_sim) &&
        console.log(
          'adaptivePredict decision ' +
            e +
            ' exec LA(1)==' +
            this.getLookaheadName(t) +
            ' line ' +
            t.LT(1).line +
            ':' +
            t.LT(1).column
        ),
        (this._input = t),
        (this._startIndex = t.index),
        (this._outerContext = n));
      let s = this.decisionToDFA[e];
      this._dfa = s;
      let r = t.mark(),
        o = t.index;
      try {
        let l;
        if (
          ((l = s.precedenceDfa ? s.getPrecedenceStartState(this.parser.getPrecedence()) : s.s0),
          l === null)
        ) {
          (n === null && (n = tt.EMPTY),
            this.debug &&
              console.log(
                'predictATN decision ' +
                  s.decision +
                  ' exec LA(1)==' +
                  this.getLookaheadName(t) +
                  ', outerContext=' +
                  n.toString(this.parser.ruleNames)
              ));
          let c = this.computeStartState(s.atnStartState, tt.EMPTY, !1);
          s.precedenceDfa
            ? ((s.s0.configs = c),
              (c = this.applyPrecedenceFilter(c)),
              (l = this.addDFAState(s, new J(null, c))),
              s.setPrecedenceStartState(this.parser.getPrecedence(), l))
            : ((l = this.addDFAState(s, new J(null, c))), (s.s0 = l));
        }
        let h = this.execATN(s, l, t, o, n);
        return (
          this.debug &&
            console.log(
              'DFA after predictATN: ' +
                s.toString(this.parser.literalNames, this.parser.symbolicNames)
            ),
          h
        );
      } finally {
        ((this._dfa = null), (this.mergeCache = null), t.seek(o), t.release(r));
      }
    }
    execATN(t, e, n, s, r) {
      let o;
      (this.debug || this.trace_atn_sim) &&
        console.log(
          'execATN decision ' +
            t.decision +
            ', DFA state ' +
            e +
            ', LA(1)==' +
            this.getLookaheadName(n) +
            ' line ' +
            n.LT(1).line +
            ':' +
            n.LT(1).column
        );
      let l = e;
      this.debug && console.log('s0 = ' + e);
      let h = n.LA(1);
      for (;;) {
        let u = this.getExistingTargetState(l, h);
        if ((u === null && (u = this.computeTargetState(t, l, h)), u === G.ERROR)) {
          let c = this.noViableAlt(n, r, l.configs, s);
          if (
            (n.seek(s),
            (o = this.getSynValidOrSemInvalidAltThatFinishedDecisionEntryRule(l.configs, r)),
            o !== I.INVALID_ALT_NUMBER)
          )
            return o;
          throw c;
        }
        if (u.requiresFullContext && this.predictionMode !== O.SLL) {
          let c = null;
          if (u.predicates !== null) {
            this.debug && console.log('DFA state has preds in DFA sim LL failover');
            let N = n.index;
            if (
              (N !== s && n.seek(s),
              (c = this.evalSemanticContext(u.predicates, r, !0)),
              c.length === 1)
            )
              return (this.debug && console.log('Full LL avoided'), c.minValue());
            N !== s && n.seek(N);
          }
          this.dfa_debug && console.log('ctx sensitive state ' + r + ' in ' + u);
          let p = !0,
            f = this.computeStartState(t.atnStartState, r, p);
          return (
            this.reportAttemptingFullContext(t, c, u.configs, s, n.index),
            (o = this.execATNWithFullContext(t, u, f, n, s, r)),
            o
          );
        }
        if (u.isAcceptState) {
          if (u.predicates === null) return u.prediction;
          let c = n.index;
          n.seek(s);
          let p = this.evalSemanticContext(u.predicates, r, !0);
          if (p.length === 0) throw this.noViableAlt(n, r, u.configs, s);
          return (
            p.length === 1 || this.reportAmbiguity(t, u, s, c, !1, p, u.configs),
            p.minValue()
          );
        }
        ((l = u), h !== d.EOF && (n.consume(), (h = n.LA(1))));
      }
    }
    getExistingTargetState(t, e) {
      let n = t.edges;
      return n === null ? null : n[e + 1] || null;
    }
    computeTargetState(t, e, n) {
      let s = this.computeReachSet(e.configs, n, !1);
      if (s === null) return (this.addDFAEdge(t, e, n, G.ERROR), G.ERROR);
      let r = new J(null, s),
        o = this.getUniqueAlt(s);
      if (this.debug) {
        let l = O.getConflictingAltSubsets(s);
        console.log(
          'SLL altSubSets=' +
            $(l) +
            ', configs=' +
            s +
            ', predict=' +
            o +
            ', allSubsetsConflict=' +
            O.allSubsetsConflict(l) +
            ', conflictingAlts=' +
            this.getConflictingAlts(s)
        );
      }
      return (
        o !== I.INVALID_ALT_NUMBER
          ? ((r.isAcceptState = !0), (r.configs.uniqueAlt = o), (r.prediction = o))
          : O.hasSLLConflictTerminatingPrediction(this.predictionMode, s) &&
            ((r.configs.conflictingAlts = this.getConflictingAlts(s)),
            (r.requiresFullContext = !0),
            (r.isAcceptState = !0),
            (r.prediction = r.configs.conflictingAlts.minValue())),
        r.isAcceptState &&
          r.configs.hasSemanticContext &&
          (this.predicateDFAState(r, this.atn.getDecisionState(t.decision)),
          r.predicates !== null && (r.prediction = I.INVALID_ALT_NUMBER)),
        (r = this.addDFAEdge(t, e, n, r)),
        r
      );
    }
    predicateDFAState(t, e) {
      let n = e.transitions.length,
        s = this.getConflictingAltsOrUniqueAlt(t.configs),
        r = this.getPredsForAmbigAlts(s, t.configs, n);
      r !== null
        ? ((t.predicates = this.getPredicatePredictions(s, r)),
          (t.prediction = I.INVALID_ALT_NUMBER))
        : (t.prediction = s.minValue());
    }
    execATNWithFullContext(t, e, n, s, r, o) {
      (this.debug || this.trace_atn_sim) && console.log('execATNWithFullContext ' + n);
      let l,
        h = !1,
        u = n;
      s.seek(r);
      let c = s.LA(1),
        p = -1;
      for (;;) {
        if (((l = this.computeReachSet(u, c, !0)), l === null)) {
          let N = this.noViableAlt(s, o, u, r);
          s.seek(r);
          let S = this.getSynValidOrSemInvalidAltThatFinishedDecisionEntryRule(u, o);
          if (S !== I.INVALID_ALT_NUMBER) return S;
          throw N;
        }
        let f = O.getConflictingAltSubsets(l);
        if (
          (this.debug &&
            console.log(
              'LL altSubSets=' +
                f +
                ', predict=' +
                O.getUniqueAlt(f) +
                ', resolvesToJustOneViableAlt=' +
                O.resolvesToJustOneViableAlt(f)
            ),
          (l.uniqueAlt = this.getUniqueAlt(l)),
          l.uniqueAlt !== I.INVALID_ALT_NUMBER)
        ) {
          p = l.uniqueAlt;
          break;
        }
        if (this.predictionMode !== O.LL_EXACT_AMBIG_DETECTION) {
          if (((p = O.resolvesToJustOneViableAlt(f)), p !== I.INVALID_ALT_NUMBER)) break;
        } else if (O.allSubsetsConflict(f) && O.allSubsetsEqual(f)) {
          ((h = !0), (p = O.getSingleViableAlt(f)));
          break;
        }
        ((u = l), c !== d.EOF && (s.consume(), (c = s.LA(1))));
      }
      return l.uniqueAlt !== I.INVALID_ALT_NUMBER
        ? (this.reportContextSensitivity(t, p, l, r, s.index), p)
        : (this.reportAmbiguity(t, e, r, s.index, h, null, l), p);
    }
    computeReachSet(t, e, n) {
      (this.debug && console.log('in computeReachSet, starting closure: ' + t),
        this.mergeCache === null && (this.mergeCache = new fn()));
      let s = new P(n),
        r = null;
      for (let l = 0; l < t.items.length; l++) {
        let h = t.items[l];
        if (
          (this.debug && console.log('testing ' + this.getTokenName(e) + ' at ' + h),
          h.state instanceof w)
        )
          (n || e === d.EOF) &&
            (r === null && (r = []),
            r.push(h),
            this.debug_add && console.log('added ' + h + ' to skippedStopStates'));
        else
          for (let u = 0; u < h.state.transitions.length; u++) {
            let c = h.state.transitions[u],
              p = this.getReachableTarget(c, e);
            if (p !== null) {
              let f = new y({ state: p }, h);
              (s.add(f, this.mergeCache),
                this.debug_add && console.log('added ' + f + ' to intermediate'));
            }
          }
      }
      let o = null;
      if (
        (r === null &&
          e !== d.EOF &&
          (s.items.length === 1 || this.getUniqueAlt(s) !== I.INVALID_ALT_NUMBER) &&
          (o = s),
        o === null)
      ) {
        o = new P(n);
        let l = new D(),
          h = e === d.EOF;
        for (let u = 0; u < s.items.length; u++) this.closure(s.items[u], o, l, !1, n, h);
      }
      if (
        (e === d.EOF && (o = this.removeAllConfigsNotInRuleStopState(o, o === s)),
        !(r === null || (n && O.hasConfigInRuleStopState(o))))
      )
        for (let l = 0; l < r.length; l++) o.add(r[l], this.mergeCache);
      return (
        this.trace_atn_sim && console.log('computeReachSet ' + t + ' -> ' + o),
        o.items.length === 0 ? null : o
      );
    }
    removeAllConfigsNotInRuleStopState(t, e) {
      if (O.allConfigsInRuleStopStates(t)) return t;
      let n = new P(t.fullCtx);
      for (let s = 0; s < t.items.length; s++) {
        let r = t.items[s];
        if (r.state instanceof w) n.add(r, this.mergeCache);
        else if (
          e &&
          r.state.epsilonOnlyTransitions &&
          this.atn.nextTokens(r.state).contains(d.EPSILON)
        ) {
          let o = this.atn.ruleToStopState[r.state.ruleIndex];
          n.add(new y({ state: o }, r), this.mergeCache);
        }
      }
      return n;
    }
    computeStartState(t, e, n) {
      let s = An(this.atn, e),
        r = new P(n);
      this.trace_atn_sim &&
        console.log(
          'computeStartState from ATN state ' + t + ' initialContext=' + s.toString(this.parser)
        );
      for (let o = 0; o < t.transitions.length; o++) {
        let l = t.transitions[o].target,
          h = new y({ state: l, alt: o + 1, context: s }, null),
          u = new D();
        this.closure(h, r, u, !0, n, !1);
      }
      return r;
    }
    applyPrecedenceFilter(t) {
      let e,
        n = [],
        s = new P(t.fullCtx);
      for (let r = 0; r < t.items.length; r++) {
        if (((e = t.items[r]), e.alt !== 1)) continue;
        let o = e.semanticContext.evalPrecedence(this.parser, this._outerContext);
        o !== null &&
          ((n[e.state.stateNumber] = e.context),
          o !== e.semanticContext
            ? s.add(new y({ semanticContext: o }, e), this.mergeCache)
            : s.add(e, this.mergeCache));
      }
      for (let r = 0; r < t.items.length; r++)
        if (((e = t.items[r]), e.alt !== 1)) {
          if (!e.precedenceFilterSuppressed) {
            let o = n[e.state.stateNumber] || null;
            if (o !== null && o.equals(e.context)) continue;
          }
          s.add(e, this.mergeCache);
        }
      return s;
    }
    getReachableTarget(t, e) {
      return t.matches(e, 0, this.atn.maxTokenType) ? t.target : null;
    }
    getPredsForAmbigAlts(t, e, n) {
      let s = [];
      for (let o = 0; o < e.items.length; o++) {
        let l = e.items[o];
        t.get(l.alt) && (s[l.alt] = L.orContext(s[l.alt] || null, l.semanticContext));
      }
      let r = 0;
      for (let o = 1; o < n + 1; o++) {
        let l = s[o] || null;
        l === null ? (s[o] = L.NONE) : l !== L.NONE && (r += 1);
      }
      return (
        r === 0 && (s = null),
        this.debug && console.log('getPredsForAmbigAlts result ' + $(s)),
        s
      );
    }
    getPredicatePredictions(t, e) {
      let n = [],
        s = !1;
      for (let r = 1; r < e.length; r++) {
        let o = e[r];
        (t !== null && t.get(r) && n.push(new Se(o, r)), o !== L.NONE && (s = !0));
      }
      return s ? n : null;
    }
    getSynValidOrSemInvalidAltThatFinishedDecisionEntryRule(t, e) {
      let n = this.splitAccordingToSemanticValidity(t, e),
        s = n[0],
        r = n[1],
        o = this.getAltThatFinishedDecisionEntryRule(s);
      return o !== I.INVALID_ALT_NUMBER ||
        (r.items.length > 0 &&
          ((o = this.getAltThatFinishedDecisionEntryRule(r)), o !== I.INVALID_ALT_NUMBER))
        ? o
        : I.INVALID_ALT_NUMBER;
    }
    getAltThatFinishedDecisionEntryRule(t) {
      let e = [];
      for (let n = 0; n < t.items.length; n++) {
        let s = t.items[n];
        (s.reachesIntoOuterContext > 0 || (s.state instanceof w && s.context.hasEmptyPath())) &&
          e.indexOf(s.alt) < 0 &&
          e.push(s.alt);
      }
      return e.length === 0 ? I.INVALID_ALT_NUMBER : Math.min.apply(null, e);
    }
    splitAccordingToSemanticValidity(t, e) {
      let n = new P(t.fullCtx),
        s = new P(t.fullCtx);
      for (let r = 0; r < t.items.length; r++) {
        let o = t.items[r];
        o.semanticContext !== L.NONE
          ? o.semanticContext.evaluate(this.parser, e)
            ? n.add(o)
            : s.add(o)
          : n.add(o);
      }
      return [n, s];
    }
    evalSemanticContext(t, e, n) {
      let s = new Q();
      for (let r = 0; r < t.length; r++) {
        let o = t[r];
        if (o.pred === L.NONE) {
          if ((s.set(o.alt), !n)) break;
          continue;
        }
        let l = o.pred.evaluate(this.parser, e);
        if (
          ((this.debug || this.dfa_debug) && console.log('eval pred ' + o + '=' + l),
          l &&
            ((this.debug || this.dfa_debug) && console.log('PREDICT ' + o.alt), s.set(o.alt), !n))
        )
          break;
      }
      return s;
    }
    closure(t, e, n, s, r, o) {
      this.closureCheckingStopState(t, e, n, s, r, 0, o);
    }
    closureCheckingStopState(t, e, n, s, r, o, l) {
      if (
        ((this.trace_atn_sim || this.debug_closure) &&
          console.log('closure(' + t.toString(this.parser, !0) + ')'),
        t.state instanceof w)
      ) {
        if (!t.context.isEmpty()) {
          for (let h = 0; h < t.context.length; h++) {
            if (t.context.getReturnState(h) === _.EMPTY_RETURN_STATE) {
              if (r) {
                e.add(new y({ state: t.state, context: _.EMPTY }, t), this.mergeCache);
                continue;
              }
              (this.debug && console.log('FALLING off rule ' + this.getRuleName(t.state.ruleIndex)),
                this.closure_(t, e, n, s, r, o, l));
              continue;
            }
            let u = this.atn.states[t.context.getReturnState(h)],
              c = t.context.getParent(h),
              p = { state: u, alt: t.alt, context: c, semanticContext: t.semanticContext },
              f = new y(p, null);
            ((f.reachesIntoOuterContext = t.reachesIntoOuterContext),
              this.closureCheckingStopState(f, e, n, s, r, o - 1, l));
          }
          return;
        }
        if (r) return void e.add(t, this.mergeCache);
        this.debug && console.log('FALLING off rule ' + this.getRuleName(t.state.ruleIndex));
      }
      this.closure_(t, e, n, s, r, o, l);
    }
    closure_(t, e, n, s, r, o, l) {
      let h = t.state;
      h.epsilonOnlyTransitions || e.add(t, this.mergeCache);
      for (let u = 0; u < h.transitions.length; u++) {
        if (u === 0 && this.canDropLoopEntryEdgeInLeftRecursiveRule(t)) continue;
        let c = h.transitions[u],
          p = s && !(c instanceof xe),
          f = this.getEpsilonTarget(t, c, p, o === 0, r, l);
        if (f !== null) {
          let N = o;
          if (t.state instanceof w) {
            if (
              (this._dfa !== null &&
                this._dfa.precedenceDfa &&
                c.outermostPrecedenceReturn === this._dfa.atnStartState.ruleIndex &&
                (f.precedenceFilterSuppressed = !0),
              (f.reachesIntoOuterContext += 1),
              n.getOrAdd(f) !== f)
            )
              continue;
            ((e.dipsIntoOuterContext = !0),
              (N -= 1),
              this.debug && console.log('dips into outer ctx: ' + f));
          } else {
            if (!c.isEpsilon && n.getOrAdd(f) !== f) continue;
            c instanceof At && N >= 0 && (N += 1);
          }
          this.closureCheckingStopState(f, e, n, p, r, N, l);
        }
      }
    }
    canDropLoopEntryEdgeInLeftRecursiveRule(t) {
      let e = t.state;
      if (
        e.stateType !== T.STAR_LOOP_ENTRY ||
        e.stateType !== T.STAR_LOOP_ENTRY ||
        !e.isPrecedenceDecision ||
        t.context.isEmpty() ||
        t.context.hasEmptyPath()
      )
        return !1;
      let n = t.context.length;
      for (let o = 0; o < n; o++)
        if (this.atn.states[t.context.getReturnState(o)].ruleIndex !== e.ruleIndex) return !1;
      let s = e.transitions[0].target.endState.stateNumber,
        r = this.atn.states[s];
      for (let o = 0; o < n; o++) {
        let l = t.context.getReturnState(o),
          h = this.atn.states[l];
        if (h.transitions.length !== 1 || !h.transitions[0].isEpsilon) return !1;
        let u = h.transitions[0].target;
        if (
          !(
            (h.stateType === T.BLOCK_END && u === e) ||
            h === r ||
            u === r ||
            (u.stateType === T.BLOCK_END &&
              u.transitions.length === 1 &&
              u.transitions[0].isEpsilon &&
              u.transitions[0].target === e)
          )
        )
          return !1;
      }
      return !0;
    }
    getRuleName(t) {
      return this.parser !== null && t >= 0 ? this.parser.ruleNames[t] : '<rule ' + t + '>';
    }
    getEpsilonTarget(t, e, n, s, r, o) {
      switch (e.serializationType) {
        case g.RULE:
          return this.ruleTransition(t, e);
        case g.PRECEDENCE:
          return this.precedenceTransition(t, e, n, s, r);
        case g.PREDICATE:
          return this.predTransition(t, e, n, s, r);
        case g.ACTION:
          return this.actionTransition(t, e);
        case g.EPSILON:
          return new y({ state: e.target }, t);
        case g.ATOM:
        case g.RANGE:
        case g.SET:
          return o && e.matches(d.EOF, 0, 1) ? new y({ state: e.target }, t) : null;
        default:
          return null;
      }
    }
    actionTransition(t, e) {
      if (this.debug) {
        let n = e.actionIndex === -1 ? 65535 : e.actionIndex;
        console.log('ACTION edge ' + e.ruleIndex + ':' + n);
      }
      return new y({ state: e.target }, t);
    }
    precedenceTransition(t, e, n, s, r) {
      this.debug &&
        (console.log(
          'PRED (collectPredicates=' + n + ') ' + e.precedence + '>=_p, ctx dependent=true'
        ),
        this.parser !== null &&
          console.log('context surrounding pred is ' + $(this.parser.getRuleInvocationStack())));
      let o = null;
      if (n && s)
        if (r) {
          let l = this._input.index;
          this._input.seek(this._startIndex);
          let h = e.getPredicate().evaluate(this.parser, this._outerContext);
          (this._input.seek(l), h && (o = new y({ state: e.target }, t)));
        } else {
          let l = L.andContext(t.semanticContext, e.getPredicate());
          o = new y({ state: e.target, semanticContext: l }, t);
        }
      else o = new y({ state: e.target }, t);
      return (this.debug && console.log('config from pred transition=' + o), o);
    }
    predTransition(t, e, n, s, r) {
      this.debug &&
        (console.log(
          'PRED (collectPredicates=' +
            n +
            ') ' +
            e.ruleIndex +
            ':' +
            e.predIndex +
            ', ctx dependent=' +
            e.isCtxDependent
        ),
        this.parser !== null &&
          console.log('context surrounding pred is ' + $(this.parser.getRuleInvocationStack())));
      let o = null;
      if (n && ((e.isCtxDependent && s) || !e.isCtxDependent))
        if (r) {
          let l = this._input.index;
          this._input.seek(this._startIndex);
          let h = e.getPredicate().evaluate(this.parser, this._outerContext);
          (this._input.seek(l), h && (o = new y({ state: e.target }, t)));
        } else {
          let l = L.andContext(t.semanticContext, e.getPredicate());
          o = new y({ state: e.target, semanticContext: l }, t);
        }
      else o = new y({ state: e.target }, t);
      return (this.debug && console.log('config from pred transition=' + o), o);
    }
    ruleTransition(t, e) {
      this.debug &&
        console.log('CALL rule ' + this.getRuleName(e.target.ruleIndex) + ', ctx=' + t.context);
      let n = e.followState,
        s = F.create(t.context, n.stateNumber);
      return new y({ state: e.target, context: s }, t);
    }
    getConflictingAlts(t) {
      let e = O.getConflictingAltSubsets(t);
      return O.getAlts(e);
    }
    getConflictingAltsOrUniqueAlt(t) {
      let e = null;
      return (
        t.uniqueAlt !== I.INVALID_ALT_NUMBER
          ? ((e = new Q()), e.set(t.uniqueAlt))
          : (e = t.conflictingAlts),
        e
      );
    }
    getTokenName(t) {
      if (t === d.EOF) return 'EOF';
      if (this.parser !== null && this.parser.literalNames !== null) {
        if (!(t >= this.parser.literalNames.length && t >= this.parser.symbolicNames.length))
          return (this.parser.literalNames[t] || this.parser.symbolicNames[t]) + '<' + t + '>';
        (console.log(t + ' ttype out of range: ' + this.parser.literalNames),
          console.log('' + this.parser.getInputStream().getTokens()));
      }
      return '' + t;
    }
    getLookaheadName(t) {
      return this.getTokenName(t.LA(1));
    }
    dumpDeadEndConfigs(t) {
      console.log('dead end configs: ');
      let e = t.getDeadEndConfigs();
      for (let n = 0; n < e.length; n++) {
        let s = e[n],
          r = 'no edges';
        if (s.state.transitions.length > 0) {
          let o = s.state.transitions[0];
          o instanceof Kt
            ? (r = 'Atom ' + this.getTokenName(o.label))
            : o instanceof Bt && (r = (o instanceof Gt ? '~' : '') + 'Set ' + o.set);
        }
        console.error(s.toString(this.parser, !0) + ':' + r);
      }
    }
    noViableAlt(t, e, n, s) {
      return new Ct(this.parser, t, t.get(s), t.LT(1), n, e);
    }
    getUniqueAlt(t) {
      let e = I.INVALID_ALT_NUMBER;
      for (let n = 0; n < t.items.length; n++) {
        let s = t.items[n];
        if (e === I.INVALID_ALT_NUMBER) e = s.alt;
        else if (s.alt !== e) return I.INVALID_ALT_NUMBER;
      }
      return e;
    }
    addDFAEdge(t, e, n, s) {
      if (
        (this.debug && console.log('EDGE ' + e + ' -> ' + s + ' upon ' + this.getTokenName(n)),
        s === null)
      )
        return null;
      if (((s = this.addDFAState(t, s)), e === null || n < -1 || n > this.atn.maxTokenType))
        return s;
      if ((e.edges === null && (e.edges = []), (e.edges[n + 1] = s), this.debug)) {
        let r = this.parser === null ? null : this.parser.literalNames,
          o = this.parser === null ? null : this.parser.symbolicNames;
        console.log(
          `DFA=
` + t.toString(r, o)
        );
      }
      return s;
    }
    addDFAState(t, e) {
      if (e === G.ERROR) return e;
      let n = t.states.get(e);
      return n !== null
        ? (this.trace_atn_sim && console.log('addDFAState ' + e + ' exists'), n)
        : ((e.stateNumber = t.states.length),
          e.configs.readOnly || (e.configs.optimizeConfigs(this), e.configs.setReadonly(!0)),
          this.trace_atn_sim && console.log('addDFAState new ' + e),
          t.states.add(e),
          this.debug && console.log('adding new DFA state: ' + e),
          e);
    }
    reportAttemptingFullContext(t, e, n, s, r) {
      if (this.debug || this.retry_debug) {
        let o = new C(s, r + 1);
        console.log(
          'reportAttemptingFullContext decision=' +
            t.decision +
            ':' +
            n +
            ', input=' +
            this.parser.getTokenStream().getText(o)
        );
      }
      this.parser !== null &&
        this.parser.getErrorListener().reportAttemptingFullContext(this.parser, t, s, r, e, n);
    }
    reportContextSensitivity(t, e, n, s, r) {
      if (this.debug || this.retry_debug) {
        let o = new C(s, r + 1);
        console.log(
          'reportContextSensitivity decision=' +
            t.decision +
            ':' +
            n +
            ', input=' +
            this.parser.getTokenStream().getText(o)
        );
      }
      this.parser !== null &&
        this.parser.getErrorListener().reportContextSensitivity(this.parser, t, s, r, e, n);
    }
    reportAmbiguity(t, e, n, s, r, o, l) {
      if (this.debug || this.retry_debug) {
        let h = new C(n, s + 1);
        console.log(
          'reportAmbiguity ' + o + ':' + l + ', input=' + this.parser.getTokenStream().getText(h)
        );
      }
      this.parser !== null &&
        this.parser.getErrorListener().reportAmbiguity(this.parser, t, n, s, r, o, l);
    }
  },
  Ce = class {
    constructor() {
      this.cache = new pt();
    }
    add(t) {
      if (t === _.EMPTY) return _.EMPTY;
      let e = this.cache.get(t) || null;
      return e !== null ? e : (this.cache.set(t, t), t);
    }
    get(t) {
      return this.cache.get(t) || null;
    }
    get length() {
      return this.cache.length;
    }
  },
  Vn = {
    ATN: I,
    ATNDeserializer: Xt,
    LexerATNSimulator: rt,
    ParserATNSimulator: _e,
    PredictionMode: O,
    PredictionContextCache: Ce,
  },
  Jt = class {
    constructor(t, e, n) {
      ((this.dfa = t), (this.literalNames = e || []), (this.symbolicNames = n || []));
    }
    toString() {
      if (this.dfa.s0 === null) return null;
      let t = '',
        e = this.dfa.sortedStates();
      for (let n = 0; n < e.length; n++) {
        let s = e[n];
        if (s.edges !== null) {
          let r = s.edges.length;
          for (let o = 0; o < r; o++) {
            let l = s.edges[o] || null;
            l !== null &&
              l.stateNumber !== 2147483647 &&
              ((t = t.concat(this.getStateString(s))),
              (t = t.concat('-')),
              (t = t.concat(this.getEdgeLabel(o))),
              (t = t.concat('->')),
              (t = t.concat(this.getStateString(l))),
              (t = t.concat(`
`)));
          }
        }
      }
      return t.length === 0 ? null : t;
    }
    getEdgeLabel(t) {
      return t === 0
        ? 'EOF'
        : this.literalNames !== null || this.symbolicNames !== null
          ? this.literalNames[t - 1] || this.symbolicNames[t - 1]
          : String.fromCharCode(t - 1);
    }
    getStateString(t) {
      let e =
        (t.isAcceptState ? ':' : '') + 's' + t.stateNumber + (t.requiresFullContext ? '^' : '');
      return t.isAcceptState
        ? t.predicates !== null
          ? e + '=>' + $(t.predicates)
          : e + '=>' + t.prediction.toString()
        : e;
    }
  },
  Re = class extends Jt {
    constructor(t) {
      super(t, null);
    }
    getEdgeLabel(t) {
      return "'" + String.fromCharCode(t) + "'";
    }
  },
  Ne = class {
    constructor(t, e) {
      if (
        (e === void 0 && (e = 0),
        (this.atnStartState = t),
        (this.decision = e),
        (this._states = new D()),
        (this.s0 = null),
        (this.precedenceDfa = !1),
        t instanceof j && t.isPrecedenceDecision)
      ) {
        this.precedenceDfa = !0;
        let n = new J(null, new P());
        ((n.edges = []), (n.isAcceptState = !1), (n.requiresFullContext = !1), (this.s0 = n));
      }
    }
    getPrecedenceStartState(t) {
      if (!this.precedenceDfa) throw 'Only precedence DFAs may contain a precedence start state.';
      return t < 0 || t >= this.s0.edges.length ? null : this.s0.edges[t] || null;
    }
    setPrecedenceStartState(t, e) {
      if (!this.precedenceDfa) throw 'Only precedence DFAs may contain a precedence start state.';
      t < 0 || (this.s0.edges[t] = e);
    }
    setPrecedenceDfa(t) {
      if (this.precedenceDfa !== t) {
        if (((this._states = new D()), t)) {
          let e = new J(null, new P());
          ((e.edges = []), (e.isAcceptState = !1), (e.requiresFullContext = !1), (this.s0 = e));
        } else this.s0 = null;
        this.precedenceDfa = t;
      }
    }
    sortedStates() {
      return this._states.values().sort(function (t, e) {
        return t.stateNumber - e.stateNumber;
      });
    }
    toString(t, e) {
      return (
        (t = t || null),
        (e = e || null),
        this.s0 === null ? '' : new Jt(this, t, e).toString()
      );
    }
    toLexerString() {
      return this.s0 === null ? '' : new Re(this).toString();
    }
    get states() {
      return this._states;
    }
  },
  zn = { DFA: Ne, DFASerializer: Jt, LexerDFASerializer: Re, PredPrediction: Se },
  Kn = { PredictionContext: _ },
  qn = { Interval: C, IntervalSet: v },
  Zt = class {
    visitTerminal(t) {}
    visitErrorNode(t) {}
    enterEveryRule(t) {}
    exitEveryRule(t) {}
  },
  Le = class {
    visit(t) {
      return Array.isArray(t)
        ? t.map(function (e) {
            return e.accept(this);
          }, this)
        : t.accept(this);
    }
    visitChildren(t) {
      return t.children ? this.visit(t.children) : null;
    }
    visitTerminal(t) {}
    visitErrorNode(t) {}
  },
  Rt = class {
    walk(t, e) {
      if (e instanceof mt || (e.isErrorNode !== void 0 && e.isErrorNode())) t.visitErrorNode(e);
      else if (e instanceof V) t.visitTerminal(e);
      else {
        this.enterRule(t, e);
        for (let n = 0; n < e.getChildCount(); n++) {
          let s = e.getChild(n);
          this.walk(t, s);
        }
        this.exitRule(t, e);
      }
    }
    enterRule(t, e) {
      let n = e.ruleContext;
      (t.enterEveryRule(n), n.enterRule(t));
    }
    exitRule(t, e) {
      let n = e.ruleContext;
      (n.exitRule(t), t.exitEveryRule(n));
    }
  };
Rt.DEFAULT = new Rt();
var Yn = {
    Trees: On,
    RuleNode: dt,
    ErrorNode: mt,
    TerminalNode: V,
    ParseTreeListener: Zt,
    ParseTreeVisitor: Le,
    ParseTreeWalker: Rt,
  },
  ot = class extends et {
    constructor(t) {
      (super({ message: '', recognizer: t, input: t.getInputStream(), ctx: t._ctx }),
        (this.offendingToken = t.getCurrentToken()));
    }
  },
  te = class extends et {
    constructor(t, e, n) {
      super({ message: Qn(e, n || null), recognizer: t, input: t.getInputStream(), ctx: t._ctx });
      let s = t._interp.atn.states[t.state].transitions[0];
      (s instanceof Te
        ? ((this.ruleIndex = s.ruleIndex), (this.predicateIndex = s.predIndex))
        : ((this.ruleIndex = 0), (this.predicateIndex = 0)),
        (this.predicate = e),
        (this.offendingToken = t.getCurrentToken()));
    }
  };
function Qn(i, t) {
  return t !== null ? t : 'failed predicate: {' + i + '}?';
}
var Ie = class extends ft {
    constructor(t) {
      (super(), (t = t || !0), (this.exactOnly = t));
    }
    reportAmbiguity(t, e, n, s, r, o, l) {
      if (this.exactOnly && !r) return;
      let h =
        'reportAmbiguity d=' +
        this.getDecisionDescription(t, e) +
        ': ambigAlts=' +
        this.getConflictingAlts(o, l) +
        ", input='" +
        t.getTokenStream().getText(new C(n, s)) +
        "'";
      t.notifyErrorListeners(h);
    }
    reportAttemptingFullContext(t, e, n, s, r, o) {
      let l =
        'reportAttemptingFullContext d=' +
        this.getDecisionDescription(t, e) +
        ", input='" +
        t.getTokenStream().getText(new C(n, s)) +
        "'";
      t.notifyErrorListeners(l);
    }
    reportContextSensitivity(t, e, n, s, r, o) {
      let l =
        'reportContextSensitivity d=' +
        this.getDecisionDescription(t, e) +
        ", input='" +
        t.getTokenStream().getText(new C(n, s)) +
        "'";
      t.notifyErrorListeners(l);
    }
    getDecisionDescription(t, e) {
      let n = e.decision,
        s = e.atnStartState.ruleIndex,
        r = t.ruleNames;
      if (s < 0 || s >= r.length) return '' + n;
      let o = r[s] || null;
      return o === null || o.length === 0 ? '' + n : `${n} (${o})`;
    }
    getConflictingAlts(t, e) {
      if (t !== null) return t;
      let n = new Q();
      for (let s = 0; s < e.items.length; s++) n.set(e.items[s].alt);
      return `{${n.values().join(', ')}}`;
    }
  },
  gn = class i extends Error {
    constructor() {
      (super(), Error.captureStackTrace(this, i));
    }
  },
  xn = class {
    reset(t) {}
    recoverInline(t) {}
    recover(t, e) {}
    sync(t) {}
    inErrorRecoveryMode(t) {}
    reportError(t) {}
  },
  Nt = class extends xn {
    constructor() {
      (super(),
        (this.errorRecoveryMode = !1),
        (this.lastErrorIndex = -1),
        (this.lastErrorStates = null),
        (this.nextTokensContext = null),
        (this.nextTokenState = 0));
    }
    reset(t) {
      this.endErrorCondition(t);
    }
    beginErrorCondition(t) {
      this.errorRecoveryMode = !0;
    }
    inErrorRecoveryMode(t) {
      return this.errorRecoveryMode;
    }
    endErrorCondition(t) {
      ((this.errorRecoveryMode = !1), (this.lastErrorStates = null), (this.lastErrorIndex = -1));
    }
    reportMatch(t) {
      this.endErrorCondition(t);
    }
    reportError(t, e) {
      this.inErrorRecoveryMode(t) ||
        (this.beginErrorCondition(t),
        e instanceof Ct
          ? this.reportNoViableAlternative(t, e)
          : e instanceof ot
            ? this.reportInputMismatch(t, e)
            : e instanceof te
              ? this.reportFailedPredicate(t, e)
              : (console.log('unknown recognition error type: ' + e.constructor.name),
                console.log(e.stack),
                t.notifyErrorListeners(e.getOffendingToken(), e.getMessage(), e)));
    }
    recover(t, e) {
      (this.lastErrorIndex === t.getInputStream().index &&
        this.lastErrorStates !== null &&
        this.lastErrorStates.indexOf(t.state) >= 0 &&
        t.consume(),
        (this.lastErrorIndex = t._input.index),
        this.lastErrorStates === null && (this.lastErrorStates = []),
        this.lastErrorStates.push(t.state));
      let n = this.getErrorRecoverySet(t);
      this.consumeUntil(t, n);
    }
    sync(t) {
      if (this.inErrorRecoveryMode(t)) return;
      let e = t._interp.atn.states[t.state],
        n = t.getTokenStream().LA(1),
        s = t.atn.nextTokens(e);
      if (s.contains(n))
        return (
          (this.nextTokensContext = null),
          void (this.nextTokenState = T.INVALID_STATE_NUMBER)
        );
      if (s.contains(d.EPSILON))
        this.nextTokensContext === null &&
          ((this.nextTokensContext = t._ctx), (this.nextTokensState = t._stateNumber));
      else
        switch (e.stateType) {
          case T.BLOCK_START:
          case T.STAR_BLOCK_START:
          case T.PLUS_BLOCK_START:
          case T.STAR_LOOP_ENTRY:
            if (this.singleTokenDeletion(t) !== null) return;
            throw new ot(t);
          case T.PLUS_LOOP_BACK:
          case T.STAR_LOOP_BACK: {
            this.reportUnwantedToken(t);
            let r = new v();
            r.addSet(t.getExpectedTokens());
            let o = r.addSet(this.getErrorRecoverySet(t));
            this.consumeUntil(t, o);
          }
        }
    }
    reportNoViableAlternative(t, e) {
      let n = t.getTokenStream(),
        s;
      s =
        n !== null
          ? e.startToken.type === d.EOF
            ? '<EOF>'
            : n.getText(new C(e.startToken.tokenIndex, e.offendingToken.tokenIndex))
          : '<unknown input>';
      let r = 'no viable alternative at input ' + this.escapeWSAndQuote(s);
      t.notifyErrorListeners(r, e.offendingToken, e);
    }
    reportInputMismatch(t, e) {
      let n =
        'mismatched input ' +
        this.getTokenErrorDisplay(e.offendingToken) +
        ' expecting ' +
        e.getExpectedTokens().toString(t.literalNames, t.symbolicNames);
      t.notifyErrorListeners(n, e.offendingToken, e);
    }
    reportFailedPredicate(t, e) {
      let n = 'rule ' + t.ruleNames[t._ctx.ruleIndex] + ' ' + e.message;
      t.notifyErrorListeners(n, e.offendingToken, e);
    }
    reportUnwantedToken(t) {
      if (this.inErrorRecoveryMode(t)) return;
      this.beginErrorCondition(t);
      let e = t.getCurrentToken(),
        n =
          'extraneous input ' +
          this.getTokenErrorDisplay(e) +
          ' expecting ' +
          this.getExpectedTokens(t).toString(t.literalNames, t.symbolicNames);
      t.notifyErrorListeners(n, e, null);
    }
    reportMissingToken(t) {
      if (this.inErrorRecoveryMode(t)) return;
      this.beginErrorCondition(t);
      let e = t.getCurrentToken(),
        n =
          'missing ' +
          this.getExpectedTokens(t).toString(t.literalNames, t.symbolicNames) +
          ' at ' +
          this.getTokenErrorDisplay(e);
      t.notifyErrorListeners(n, e, null);
    }
    recoverInline(t) {
      let e = this.singleTokenDeletion(t);
      if (e !== null) return (t.consume(), e);
      if (this.singleTokenInsertion(t)) return this.getMissingSymbol(t);
      throw new ot(t);
    }
    singleTokenInsertion(t) {
      let e = t.getTokenStream().LA(1),
        n = t._interp.atn,
        s = n.states[t.state].transitions[0].target;
      return !!n.nextTokens(s, t._ctx).contains(e) && (this.reportMissingToken(t), !0);
    }
    singleTokenDeletion(t) {
      let e = t.getTokenStream().LA(2);
      if (this.getExpectedTokens(t).contains(e)) {
        (this.reportUnwantedToken(t), t.consume());
        let n = t.getCurrentToken();
        return (this.reportMatch(t), n);
      }
      return null;
    }
    getMissingSymbol(t) {
      let e = t.getCurrentToken(),
        n = this.getExpectedTokens(t).first(),
        s;
      s = n === d.EOF ? '<missing EOF>' : '<missing ' + t.literalNames[n] + '>';
      let r = e,
        o = t.getTokenStream().LT(-1);
      return (
        r.type === d.EOF && o !== null && (r = o),
        t.getTokenFactory().create(r.source, n, s, d.DEFAULT_CHANNEL, -1, -1, r.line, r.column)
      );
    }
    getExpectedTokens(t) {
      return t.getExpectedTokens();
    }
    getTokenErrorDisplay(t) {
      if (t === null) return '<no token>';
      let e = t.text;
      return (
        e === null && (e = t.type === d.EOF ? '<EOF>' : '<' + t.type + '>'),
        this.escapeWSAndQuote(e)
      );
    }
    escapeWSAndQuote(t) {
      return (
        "'" +
        (t = (t = (t = t.replace(/\n/g, '\\n')).replace(/\r/g, '\\r')).replace(/\t/g, '\\t')) +
        "'"
      );
    }
    getErrorRecoverySet(t) {
      let e = t._interp.atn,
        n = t._ctx,
        s = new v();
      for (; n !== null && n.invokingState >= 0; ) {
        let r = e.states[n.invokingState].transitions[0],
          o = e.nextTokens(r.followState);
        (s.addSet(o), (n = n.parentCtx));
      }
      return (s.removeOne(d.EPSILON), s);
    }
    consumeUntil(t, e) {
      let n = t.getTokenStream().LA(1);
      for (; n !== d.EOF && !e.contains(n); ) (t.consume(), (n = t.getTokenStream().LA(1)));
    }
  },
  ye = class extends Nt {
    constructor() {
      super();
    }
    recover(t, e) {
      let n = t._ctx;
      for (; n !== null; ) ((n.exception = e), (n = n.parentCtx));
      throw new gn(e);
    }
    recoverInline(t) {
      this.recover(t, new ot(t));
    }
    sync(t) {}
  },
  Xn = {
    RecognitionException: et,
    NoViableAltException: Ct,
    LexerNoViableAltException: $t,
    InputMismatchException: ot,
    FailedPredicateException: te,
    DiagnosticErrorListener: Ie,
    BailErrorStrategy: ye,
    DefaultErrorStrategy: Nt,
    ErrorListener: ft,
  },
  Z = class {
    constructor(t, e) {
      if (
        ((this.name = '<empty>'),
        (this.strdata = t),
        (this.decodeToUnicodeCodePoints = e || !1),
        (this._index = 0),
        (this.data = []),
        this.decodeToUnicodeCodePoints)
      )
        for (let n = 0; n < this.strdata.length; ) {
          let s = this.strdata.codePointAt(n);
          (this.data.push(s), (n += s <= 65535 ? 1 : 2));
        }
      else {
        this.data = new Array(this.strdata.length);
        for (let n = 0; n < this.strdata.length; n++) this.data[n] = this.strdata.charCodeAt(n);
      }
      this._size = this.data.length;
    }
    reset() {
      this._index = 0;
    }
    consume() {
      if (this._index >= this._size) throw 'cannot consume EOF';
      this._index += 1;
    }
    LA(t) {
      if (t === 0) return 0;
      t < 0 && (t += 1);
      let e = this._index + t - 1;
      return e < 0 || e >= this._size ? d.EOF : this.data[e];
    }
    LT(t) {
      return this.LA(t);
    }
    mark() {
      return -1;
    }
    release(t) {}
    seek(t) {
      t <= this._index ? (this._index = t) : (this._index = Math.min(t, this._size));
    }
    getText(t, e) {
      if ((e >= this._size && (e = this._size - 1), t >= this._size)) return '';
      if (this.decodeToUnicodeCodePoints) {
        let n = '';
        for (let s = t; s <= e; s++) n += String.fromCodePoint(this.data[s]);
        return n;
      }
      return this.strdata.slice(t, e + 1);
    }
    toString() {
      return this.strdata;
    }
    get index() {
      return this._index;
    }
    get size() {
      return this._size;
    }
  },
  ee = class extends Z {
    constructor(t, e) {
      super(t, e);
    }
  },
  Cn = ut(763),
  Rn = typeof process < 'u' && process.versions != null && process.versions.node != null,
  Oe = class extends ee {
    static fromPath(t, e, n) {
      if (!Rn) throw new Error('FileStream is only available when running in Node!');
      Cn.readFile(t, e, function (s, r) {
        let o = null;
        (r !== null && (o = new Z(r, !0)), n(s, o));
      });
    }
    constructor(t, e, n) {
      if (!Rn) throw new Error('FileStream is only available when running in Node!');
      (super(Cn.readFileSync(t, e || 'utf-8'), n), (this.fileName = t));
    }
  },
  wn = {
    fromString: function (i) {
      return new Z(i, !0);
    },
    fromBlob: function (i, t, e, n) {
      let s = new window.FileReader();
      ((s.onload = function (r) {
        let o = new Z(r.target.result, !0);
        e(o);
      }),
        (s.onerror = n),
        s.readAsText(i, t));
    },
    fromBuffer: function (i, t) {
      return new Z(i.toString(t), !0);
    },
    fromPath: function (i, t, e) {
      Oe.fromPath(i, t, e);
    },
    fromPathSync: function (i, t) {
      return new Oe(i, t);
    },
  },
  Wn = {
    arrayToString: $,
    stringToCharArray: function (i) {
      let t = new Uint16Array(i.length);
      for (let e = 0; e < i.length; e++) t[e] = i.charCodeAt(e);
      return t;
    },
  },
  En = class {},
  ke = class extends En {
    constructor(t) {
      (super(),
        (this.tokenSource = t),
        (this.tokens = []),
        (this.index = -1),
        (this.fetchedEOF = !1));
    }
    mark() {
      return 0;
    }
    release(t) {}
    reset() {
      this.seek(0);
    }
    seek(t) {
      (this.lazyInit(), (this.index = this.adjustSeekIndex(t)));
    }
    get size() {
      return this.tokens.length;
    }
    get(t) {
      return (this.lazyInit(), this.tokens[t]);
    }
    consume() {
      let t = !1;
      if (
        ((t =
          this.index >= 0 &&
          (this.fetchedEOF
            ? this.index < this.tokens.length - 1
            : this.index < this.tokens.length)),
        !t && this.LA(1) === d.EOF)
      )
        throw 'cannot consume EOF';
      this.sync(this.index + 1) && (this.index = this.adjustSeekIndex(this.index + 1));
    }
    sync(t) {
      let e = t - this.tokens.length + 1;
      return !(e > 0) || this.fetch(e) >= e;
    }
    fetch(t) {
      if (this.fetchedEOF) return 0;
      for (let e = 0; e < t; e++) {
        let n = this.tokenSource.nextToken();
        if (((n.tokenIndex = this.tokens.length), this.tokens.push(n), n.type === d.EOF))
          return ((this.fetchedEOF = !0), e + 1);
      }
      return t;
    }
    getTokens(t, e, n) {
      if ((n === void 0 && (n = null), t < 0 || e < 0)) return null;
      this.lazyInit();
      let s = [];
      e >= this.tokens.length && (e = this.tokens.length - 1);
      for (let r = t; r < e; r++) {
        let o = this.tokens[r];
        if (o.type === d.EOF) break;
        (n === null || n.contains(o.type)) && s.push(o);
      }
      return s;
    }
    LA(t) {
      return this.LT(t).type;
    }
    LB(t) {
      return this.index - t < 0 ? null : this.tokens[this.index - t];
    }
    LT(t) {
      if ((this.lazyInit(), t === 0)) return null;
      if (t < 0) return this.LB(-t);
      let e = this.index + t - 1;
      return (
        this.sync(e),
        e >= this.tokens.length ? this.tokens[this.tokens.length - 1] : this.tokens[e]
      );
    }
    adjustSeekIndex(t) {
      return t;
    }
    lazyInit() {
      this.index === -1 && this.setup();
    }
    setup() {
      (this.sync(0), (this.index = this.adjustSeekIndex(0)));
    }
    setTokenSource(t) {
      ((this.tokenSource = t), (this.tokens = []), (this.index = -1), (this.fetchedEOF = !1));
    }
    nextTokenOnChannel(t, e) {
      if ((this.sync(t), t >= this.tokens.length)) return -1;
      let n = this.tokens[t];
      for (; n.channel !== e; ) {
        if (n.type === d.EOF) return -1;
        ((t += 1), this.sync(t), (n = this.tokens[t]));
      }
      return t;
    }
    previousTokenOnChannel(t, e) {
      for (; t >= 0 && this.tokens[t].channel !== e; ) t -= 1;
      return t;
    }
    getHiddenTokensToRight(t, e) {
      if ((e === void 0 && (e = -1), this.lazyInit(), t < 0 || t >= this.tokens.length))
        throw t + ' not in 0..' + this.tokens.length - 1;
      let n = this.nextTokenOnChannel(t + 1, k.DEFAULT_TOKEN_CHANNEL),
        s = t + 1,
        r = n === -1 ? this.tokens.length - 1 : n;
      return this.filterForChannel(s, r, e);
    }
    getHiddenTokensToLeft(t, e) {
      if ((e === void 0 && (e = -1), this.lazyInit(), t < 0 || t >= this.tokens.length))
        throw t + ' not in 0..' + this.tokens.length - 1;
      let n = this.previousTokenOnChannel(t - 1, k.DEFAULT_TOKEN_CHANNEL);
      if (n === t - 1) return null;
      let s = n + 1,
        r = t - 1;
      return this.filterForChannel(s, r, e);
    }
    filterForChannel(t, e, n) {
      let s = [];
      for (let r = t; r < e + 1; r++) {
        let o = this.tokens[r];
        n === -1
          ? o.channel !== k.DEFAULT_TOKEN_CHANNEL && s.push(o)
          : o.channel === n && s.push(o);
      }
      return s.length === 0 ? null : s;
    }
    getSourceName() {
      return this.tokenSource.getSourceName();
    }
    getText(t) {
      (this.lazyInit(), this.fill(), t || (t = new C(0, this.tokens.length - 1)));
      let e = t.start;
      e instanceof d && (e = e.tokenIndex);
      let n = t.stop;
      if ((n instanceof d && (n = n.tokenIndex), e === null || n === null || e < 0 || n < 0))
        return '';
      n >= this.tokens.length && (n = this.tokens.length - 1);
      let s = '';
      for (let r = e; r < n + 1; r++) {
        let o = this.tokens[r];
        if (o.type === d.EOF) break;
        s += o.text;
      }
      return s;
    }
    fill() {
      for (this.lazyInit(); this.fetch(1e3) === 1e3; );
    }
  };
Object.defineProperty(ke, 'size', {
  get: function () {
    return this.tokens.length;
  },
});
var we = class extends ke {
    constructor(t, e) {
      (super(t), (this.channel = e === void 0 ? d.DEFAULT_CHANNEL : e));
    }
    adjustSeekIndex(t) {
      return this.nextTokenOnChannel(t, this.channel);
    }
    LB(t) {
      if (t === 0 || this.index - t < 0) return null;
      let e = this.index,
        n = 1;
      for (; n <= t; ) ((e = this.previousTokenOnChannel(e - 1, this.channel)), (n += 1));
      return e < 0 ? null : this.tokens[e];
    }
    LT(t) {
      if ((this.lazyInit(), t === 0)) return null;
      if (t < 0) return this.LB(-t);
      let e = this.index,
        n = 1;
      for (; n < t; )
        (this.sync(e + 1) && (e = this.nextTokenOnChannel(e + 1, this.channel)), (n += 1));
      return this.tokens[e];
    }
    getNumberOfOnChannelTokens() {
      let t = 0;
      this.fill();
      for (let e = 0; e < this.tokens.length; e++) {
        let n = this.tokens[e];
        if ((n.channel === this.channel && (t += 1), n.type === d.EOF)) break;
      }
      return t;
    }
  },
  Tn = class extends Zt {
    constructor(t) {
      (super(), (this.parser = t));
    }
    enterEveryRule(t) {
      console.log(
        'enter   ' + this.parser.ruleNames[t.ruleIndex] + ', LT(1)=' + this.parser._input.LT(1).text
      );
    }
    visitTerminal(t) {
      console.log(
        'consume ' + t.symbol + ' rule ' + this.parser.ruleNames[this.parser._ctx.ruleIndex]
      );
    }
    exitEveryRule(t) {
      console.log(
        'exit    ' + this.parser.ruleNames[t.ruleIndex] + ', LT(1)=' + this.parser._input.LT(1).text
      );
    }
  },
  ne = class extends _t {
    constructor(t) {
      (super(),
        (this._input = null),
        (this._errHandler = new Nt()),
        (this._precedenceStack = []),
        this._precedenceStack.push(0),
        (this._ctx = null),
        (this.buildParseTrees = !0),
        (this._tracer = null),
        (this._parseListeners = null),
        (this._syntaxErrors = 0),
        this.setInputStream(t));
    }
    reset() {
      (this._input !== null && this._input.seek(0),
        this._errHandler.reset(this),
        (this._ctx = null),
        (this._syntaxErrors = 0),
        this.setTrace(!1),
        (this._precedenceStack = []),
        this._precedenceStack.push(0),
        this._interp !== null && this._interp.reset());
    }
    match(t) {
      let e = this.getCurrentToken();
      return (
        e.type === t
          ? (this._errHandler.reportMatch(this), this.consume())
          : ((e = this._errHandler.recoverInline(this)),
            this.buildParseTrees && e.tokenIndex === -1 && this._ctx.addErrorNode(e)),
        e
      );
    }
    matchWildcard() {
      let t = this.getCurrentToken();
      return (
        t.type > 0
          ? (this._errHandler.reportMatch(this), this.consume())
          : ((t = this._errHandler.recoverInline(this)),
            this.buildParseTrees && t.tokenIndex === -1 && this._ctx.addErrorNode(t)),
        t
      );
    }
    getParseListeners() {
      return this._parseListeners || [];
    }
    addParseListener(t) {
      if (t === null) throw 'listener';
      (this._parseListeners === null && (this._parseListeners = []), this._parseListeners.push(t));
    }
    removeParseListener(t) {
      if (this._parseListeners !== null) {
        let e = this._parseListeners.indexOf(t);
        (e >= 0 && this._parseListeners.splice(e, 1),
          this._parseListeners.length === 0 && (this._parseListeners = null));
      }
    }
    removeParseListeners() {
      this._parseListeners = null;
    }
    triggerEnterRuleEvent() {
      if (this._parseListeners !== null) {
        let t = this._ctx;
        this._parseListeners.forEach(function (e) {
          (e.enterEveryRule(t), t.enterRule(e));
        });
      }
    }
    triggerExitRuleEvent() {
      if (this._parseListeners !== null) {
        let t = this._ctx;
        this._parseListeners
          .slice(0)
          .reverse()
          .forEach(function (e) {
            (t.exitRule(e), e.exitEveryRule(t));
          });
      }
    }
    getTokenFactory() {
      return this._input.tokenSource._factory;
    }
    setTokenFactory(t) {
      this._input.tokenSource._factory = t;
    }
    getATNWithBypassAlts() {
      let t = this.getSerializedATN();
      if (t === null) throw 'The current parser does not support an ATN with bypass alternatives.';
      let e = this.bypassAltsAtnCache[t];
      if (e === null) {
        let n = new ct();
        ((n.generateRuleBypassTransitions = !0),
          (e = new Xt(n).deserialize(t)),
          (this.bypassAltsAtnCache[t] = e));
      }
      return e;
    }
    getInputStream() {
      return this.getTokenStream();
    }
    setInputStream(t) {
      this.setTokenStream(t);
    }
    getTokenStream() {
      return this._input;
    }
    setTokenStream(t) {
      ((this._input = null), this.reset(), (this._input = t));
    }
    get syntaxErrorsCount() {
      return this._syntaxErrors;
    }
    getCurrentToken() {
      return this._input.LT(1);
    }
    notifyErrorListeners(t, e, n) {
      ((n = n || null),
        (e = e || null) === null && (e = this.getCurrentToken()),
        (this._syntaxErrors += 1));
      let s = e.line,
        r = e.column;
      this.getErrorListener().syntaxError(this, e, s, r, t, n);
    }
    consume() {
      let t = this.getCurrentToken();
      t.type !== d.EOF && this.getInputStream().consume();
      let e = this._parseListeners !== null && this._parseListeners.length > 0;
      if (this.buildParseTrees || e) {
        let n;
        ((n = this._errHandler.inErrorRecoveryMode(this)
          ? this._ctx.addErrorNode(t)
          : this._ctx.addTokenNode(t)),
          (n.invokingState = this.state),
          e &&
            this._parseListeners.forEach(function (s) {
              n instanceof mt || (n.isErrorNode !== void 0 && n.isErrorNode())
                ? s.visitErrorNode(n)
                : n instanceof V && s.visitTerminal(n);
            }));
      }
      return t;
    }
    addContextToParseTree() {
      this._ctx.parentCtx !== null && this._ctx.parentCtx.addChild(this._ctx);
    }
    enterRule(t, e, n) {
      ((this.state = e),
        (this._ctx = t),
        (this._ctx.start = this._input.LT(1)),
        this.buildParseTrees && this.addContextToParseTree(),
        this.triggerEnterRuleEvent());
    }
    exitRule() {
      ((this._ctx.stop = this._input.LT(-1)),
        this.triggerExitRuleEvent(),
        (this.state = this._ctx.invokingState),
        (this._ctx = this._ctx.parentCtx));
    }
    enterOuterAlt(t, e) {
      (t.setAltNumber(e),
        this.buildParseTrees &&
          this._ctx !== t &&
          this._ctx.parentCtx !== null &&
          (this._ctx.parentCtx.removeLastChild(), this._ctx.parentCtx.addChild(t)),
        (this._ctx = t));
    }
    getPrecedence() {
      return this._precedenceStack.length === 0
        ? -1
        : this._precedenceStack[this._precedenceStack.length - 1];
    }
    enterRecursionRule(t, e, n, s) {
      ((this.state = e),
        this._precedenceStack.push(s),
        (this._ctx = t),
        (this._ctx.start = this._input.LT(1)),
        this.triggerEnterRuleEvent());
    }
    pushNewRecursionContext(t, e, n) {
      let s = this._ctx;
      ((s.parentCtx = t),
        (s.invokingState = e),
        (s.stop = this._input.LT(-1)),
        (this._ctx = t),
        (this._ctx.start = s.start),
        this.buildParseTrees && this._ctx.addChild(s),
        this.triggerEnterRuleEvent());
    }
    unrollRecursionContexts(t) {
      (this._precedenceStack.pop(), (this._ctx.stop = this._input.LT(-1)));
      let e = this._ctx,
        n = this.getParseListeners();
      if (n !== null && n.length > 0)
        for (; this._ctx !== t; ) (this.triggerExitRuleEvent(), (this._ctx = this._ctx.parentCtx));
      else this._ctx = t;
      ((e.parentCtx = t), this.buildParseTrees && t !== null && t.addChild(e));
    }
    getInvokingContext(t) {
      let e = this._ctx;
      for (; e !== null; ) {
        if (e.ruleIndex === t) return e;
        e = e.parentCtx;
      }
      return null;
    }
    precpred(t, e) {
      return e >= this._precedenceStack[this._precedenceStack.length - 1];
    }
    inContext(t) {
      return !1;
    }
    isExpectedToken(t) {
      let e = this._interp.atn,
        n = this._ctx,
        s = e.states[this.state],
        r = e.nextTokens(s);
      if (r.contains(t)) return !0;
      if (!r.contains(d.EPSILON)) return !1;
      for (; n !== null && n.invokingState >= 0 && r.contains(d.EPSILON); ) {
        let o = e.states[n.invokingState].transitions[0];
        if (((r = e.nextTokens(o.followState)), r.contains(t))) return !0;
        n = n.parentCtx;
      }
      return !(!r.contains(d.EPSILON) || t !== d.EOF);
    }
    getExpectedTokens() {
      return this._interp.atn.getExpectedTokens(this.state, this._ctx);
    }
    getExpectedTokensWithinCurrentRule() {
      let t = this._interp.atn,
        e = t.states[this.state];
      return t.nextTokens(e);
    }
    getRuleIndex(t) {
      let e = this.getRuleIndexMap()[t];
      return e !== null ? e : -1;
    }
    getRuleInvocationStack(t) {
      (t = t || null) === null && (t = this._ctx);
      let e = [];
      for (; t !== null; ) {
        let n = t.ruleIndex;
        (n < 0 ? e.push('n/a') : e.push(this.ruleNames[n]), (t = t.parentCtx));
      }
      return e;
    }
    getDFAStrings() {
      return this._interp.decisionToDFA.toString();
    }
    dumpDFA() {
      let t = !1;
      for (let e = 0; e < this._interp.decisionToDFA.length; e++) {
        let n = this._interp.decisionToDFA[e];
        n.states.length > 0 &&
          (t && console.log(),
          this.printer.println('Decision ' + n.decision + ':'),
          this.printer.print(n.toString(this.literalNames, this.symbolicNames)),
          (t = !0));
      }
    }
    getSourceName() {
      return this._input.getSourceName();
    }
    setTrace(t) {
      t
        ? (this._tracer !== null && this.removeParseListener(this._tracer),
          (this._tracer = new Tn(this)),
          this.addParseListener(this._tracer))
        : (this.removeParseListener(this._tracer), (this._tracer = null));
    }
  };
ne.bypassAltsAtnCache = {};
var Pe = class extends V {
    constructor(t) {
      (super(), (this.parentCtx = null), (this.symbol = t));
    }
    getChild(t) {
      return null;
    }
    getSymbol() {
      return this.symbol;
    }
    getParent() {
      return this.parentCtx;
    }
    getPayload() {
      return this.symbol;
    }
    getSourceInterval() {
      if (this.symbol === null) return C.INVALID_INTERVAL;
      let t = this.symbol.tokenIndex;
      return new C(t, t);
    }
    getChildCount() {
      return 0;
    }
    accept(t) {
      return t.visitTerminal(this);
    }
    getText() {
      return this.symbol.text;
    }
    toString() {
      return this.symbol.type === d.EOF ? '<EOF>' : this.symbol.text;
    }
  },
  De = class extends Pe {
    constructor(t) {
      super(t);
    }
    isErrorNode() {
      return !0;
    }
    accept(t) {
      return t.visitErrorNode(this);
    }
  },
  se = class extends tt {
    constructor(t, e) {
      (super(t, e),
        (this.children = null),
        (this.start = null),
        (this.stop = null),
        (this.exception = null));
    }
    copyFrom(t) {
      ((this.parentCtx = t.parentCtx),
        (this.invokingState = t.invokingState),
        (this.children = null),
        (this.start = t.start),
        (this.stop = t.stop),
        t.children &&
          ((this.children = []),
          t.children.map(function (e) {
            e instanceof De && (this.children.push(e), (e.parentCtx = this));
          }, this)));
    }
    enterRule(t) {}
    exitRule(t) {}
    addChild(t) {
      return (this.children === null && (this.children = []), this.children.push(t), t);
    }
    removeLastChild() {
      this.children !== null && this.children.pop();
    }
    addTokenNode(t) {
      let e = new Pe(t);
      return (this.addChild(e), (e.parentCtx = this), e);
    }
    addErrorNode(t) {
      let e = new De(t);
      return (this.addChild(e), (e.parentCtx = this), e);
    }
    getChild(t, e) {
      if (((e = e || null), this.children === null || t < 0 || t >= this.children.length))
        return null;
      if (e === null) return this.children[t];
      for (let n = 0; n < this.children.length; n++) {
        let s = this.children[n];
        if (s instanceof e) {
          if (t === 0) return s;
          t -= 1;
        }
      }
      return null;
    }
    getToken(t, e) {
      if (this.children === null || e < 0 || e >= this.children.length) return null;
      for (let n = 0; n < this.children.length; n++) {
        let s = this.children[n];
        if (s instanceof V && s.symbol.type === t) {
          if (e === 0) return s;
          e -= 1;
        }
      }
      return null;
    }
    getTokens(t) {
      if (this.children === null) return [];
      {
        let e = [];
        for (let n = 0; n < this.children.length; n++) {
          let s = this.children[n];
          s instanceof V && s.symbol.type === t && e.push(s);
        }
        return e;
      }
    }
    getTypedRuleContext(t, e) {
      return this.getChild(e, t);
    }
    getTypedRuleContexts(t) {
      if (this.children === null) return [];
      {
        let e = [];
        for (let n = 0; n < this.children.length; n++) {
          let s = this.children[n];
          s instanceof t && e.push(s);
        }
        return e;
      }
    }
    getChildCount() {
      return this.children === null ? 0 : this.children.length;
    }
    getSourceInterval() {
      return this.start === null || this.stop === null
        ? C.INVALID_INTERVAL
        : new C(this.start.tokenIndex, this.stop.tokenIndex);
    }
  };
tt.EMPTY = new se();
var W = class W {
  constructor(t) {
    ((this.tokens = t), (this.programs = new Map()));
  }
  getTokenStream() {
    return this.tokens;
  }
  insertAfter(t, e) {
    let n,
      s = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : W.DEFAULT_PROGRAM_NAME;
    n = typeof t == 'number' ? t : t.tokenIndex;
    let r = this.getProgram(s),
      o = new ve(this.tokens, n, r.length, e);
    r.push(o);
  }
  insertBefore(t, e) {
    let n,
      s = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : W.DEFAULT_PROGRAM_NAME;
    n = typeof t == 'number' ? t : t.tokenIndex;
    let r = this.getProgram(s),
      o = new st(this.tokens, n, r.length, e);
    r.push(o);
  }
  replaceSingle(t, e) {
    let n = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : W.DEFAULT_PROGRAM_NAME;
    this.replace(t, t, e, n);
  }
  replace(t, e, n) {
    let s = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : W.DEFAULT_PROGRAM_NAME;
    if (
      (typeof t != 'number' && (t = t.tokenIndex),
      typeof e != 'number' && (e = e.tokenIndex),
      t > e || t < 0 || e < 0 || e >= this.tokens.size)
    )
      throw new RangeError(`replace: range invalid: ${t}..${e}(size=${this.tokens.size})`);
    let r = this.getProgram(s),
      o = new Et(this.tokens, t, e, r.length, n);
    r.push(o);
  }
  delete(t, e) {
    let n = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : W.DEFAULT_PROGRAM_NAME;
    (e === void 0 && (e = t), this.replace(t, e, null, n));
  }
  getProgram(t) {
    let e = this.programs.get(t);
    return (e == null && (e = this.initializeProgram(t)), e);
  }
  initializeProgram(t) {
    let e = [];
    return (this.programs.set(t, e), e);
  }
  getText(t) {
    let e,
      n = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : W.DEFAULT_PROGRAM_NAME;
    ((e = t instanceof C ? t : new C(0, this.tokens.size - 1)), typeof t == 'string' && (n = t));
    let s = this.programs.get(n),
      r = e.start,
      o = e.stop;
    if (
      (o > this.tokens.size - 1 && (o = this.tokens.size - 1),
      r < 0 && (r = 0),
      s == null || s.length === 0)
    )
      return this.tokens.getText(new C(r, o));
    let l = [],
      h = this.reduceToSingleOperationPerIndex(s),
      u = r;
    for (; u <= o && u < this.tokens.size; ) {
      let c = h.get(u);
      h.delete(u);
      let p = this.tokens.get(u);
      c == null ? (p.type !== d.EOF && l.push(String(p.text)), u++) : (u = c.execute(l));
    }
    if (o === this.tokens.size - 1)
      for (let c of h.values()) c.index >= this.tokens.size - 1 && l.push(c.text.toString());
    return l.join('');
  }
  reduceToSingleOperationPerIndex(t) {
    for (let n = 0; n < t.length; n++) {
      let s = t[n];
      if (s == null || !(s instanceof Et)) continue;
      let r = s,
        o = this.getKindOfOps(t, st, n);
      for (let h of o)
        h.index === r.index
          ? ((t[h.instructionIndex] = void 0),
            (r.text = h.text.toString() + (r.text != null ? r.text.toString() : '')))
          : h.index > r.index && h.index <= r.lastIndex && (t[h.instructionIndex] = void 0);
      let l = this.getKindOfOps(t, Et, n);
      for (let h of l) {
        if (h.index >= r.index && h.lastIndex <= r.lastIndex) {
          t[h.instructionIndex] = void 0;
          continue;
        }
        let u = h.lastIndex < r.index || h.index > r.lastIndex;
        if (h.text != null || r.text != null || u) {
          if (!u) throw new Error(`replace op boundaries of ${r} overlap with previous ${h}`);
        } else
          ((t[h.instructionIndex] = void 0),
            (r.index = Math.min(h.index, r.index)),
            (r.lastIndex = Math.max(h.lastIndex, r.lastIndex)));
      }
    }
    for (let n = 0; n < t.length; n++) {
      let s = t[n];
      if (s == null || !(s instanceof st)) continue;
      let r = s,
        o = this.getKindOfOps(t, st, n);
      for (let h of o)
        h.index === r.index &&
          (h instanceof ve
            ? ((r.text = this.catOpText(h.text, r.text)), (t[h.instructionIndex] = void 0))
            : h instanceof st &&
              ((r.text = this.catOpText(r.text, h.text)), (t[h.instructionIndex] = void 0)));
      let l = this.getKindOfOps(t, Et, n);
      for (let h of l)
        if (r.index !== h.index) {
          if (r.index >= h.index && r.index <= h.lastIndex)
            throw new Error(`insert op ${r} within boundaries of previous ${h}`);
        } else ((h.text = this.catOpText(r.text, h.text)), (t[n] = void 0));
    }
    let e = new Map();
    for (let n of t)
      if (n != null) {
        if (e.get(n.index) != null) throw new Error('should only be one op per index');
        e.set(n.index, n);
      }
    return e;
  }
  catOpText(t, e) {
    let n = '',
      s = '';
    return (t != null && (n = t.toString()), e != null && (s = e.toString()), n + s);
  }
  getKindOfOps(t, e, n) {
    return t.slice(0, n).filter((s) => s && s instanceof e);
  }
};
A(W, 'DEFAULT_PROGRAM_NAME', 'default');
var be = W,
  Fe = class {
    constructor(t, e, n, s) {
      ((this.tokens = t),
        (this.instructionIndex = n),
        (this.index = e),
        (this.text = s === void 0 ? '' : s));
    }
    toString() {
      let t = this.constructor.name,
        e = t.indexOf('$');
      return (
        (t = t.substring(e + 1, t.length)),
        '<' + t + '@' + this.tokens.get(this.index) + ':"' + this.text + '">'
      );
    }
  },
  st = class extends Fe {
    constructor(t, e, n, s) {
      super(t, e, n, s);
    }
    execute(t) {
      return (
        this.text && t.push(this.text.toString()),
        this.tokens.get(this.index).type !== d.EOF &&
          t.push(String(this.tokens.get(this.index).text)),
        this.index + 1
      );
    }
  },
  ve = class extends st {
    constructor(t, e, n, s) {
      super(t, e + 1, n, s);
    }
  },
  Et = class extends Fe {
    constructor(t, e, n, s, r) {
      (super(t, e, s, r), (this.lastIndex = n));
    }
    execute(t) {
      return (this.text && t.push(this.text.toString()), this.lastIndex + 1);
    }
    toString() {
      return this.text == null
        ? '<DeleteOp@' + this.tokens.get(this.index) + '..' + this.tokens.get(this.lastIndex) + '>'
        : '<ReplaceOp@' +
            this.tokens.get(this.index) +
            '..' +
            this.tokens.get(this.lastIndex) +
            ':"' +
            this.text +
            '">';
    }
  },
  jn = {
    atn: Vn,
    dfa: zn,
    context: Kn,
    misc: qn,
    tree: Yn,
    error: Xn,
    Token: d,
    CommonToken: gt,
    CharStreams: wn,
    CharStream: Z,
    InputStream: ee,
    CommonTokenStream: we,
    Lexer: k,
    Parser: ne,
    ParserRuleContext: se,
    Interval: C,
    IntervalSet: v,
    LL1Analyzer: St,
    Utils: Wn,
    TokenStreamRewriter: be,
  },
  ss = R.MG,
  rs = R.fr,
  is = R.sR,
  os = R.Zo,
  ls = R.iH,
  as = R.rt,
  hs = R.jB,
  us = R.M8,
  cs = R.$t,
  ds = R.aq,
  ps = R.pG,
  fs = R.eP,
  gs = R.KU,
  xs = R.zW,
  Es = R.IX,
  Ts = R.mY,
  As = R.a7,
  ms = R.JG,
  Ss = R.ay,
  _s = R.X2,
  Cs = R.WU,
  Rs = R.Uw,
  Ns = R.gw,
  Ls = R.iX,
  Is = R.re,
  ys = R.Pg,
  Os = R.tD,
  ks = R.R$,
  ws = R.Dj,
  Ps = R.m7,
  Ds = R.NZ,
  bs = R.xo,
  Fs = R.ou,
  vs = R.qC,
  Us = R.mD,
  E = R.Ay;
var $n = [
    4, 0, 36, 352, 6, -1, 2, 0, 7, 0, 2, 1, 7, 1, 2, 2, 7, 2, 2, 3, 7, 3, 2, 4, 7, 4, 2, 5, 7, 5, 2,
    6, 7, 6, 2, 7, 7, 7, 2, 8, 7, 8, 2, 9, 7, 9, 2, 10, 7, 10, 2, 11, 7, 11, 2, 12, 7, 12, 2, 13, 7,
    13, 2, 14, 7, 14, 2, 15, 7, 15, 2, 16, 7, 16, 2, 17, 7, 17, 2, 18, 7, 18, 2, 19, 7, 19, 2, 20,
    7, 20, 2, 21, 7, 21, 2, 22, 7, 22, 2, 23, 7, 23, 2, 24, 7, 24, 2, 25, 7, 25, 2, 26, 7, 26, 2,
    27, 7, 27, 2, 28, 7, 28, 2, 29, 7, 29, 2, 30, 7, 30, 2, 31, 7, 31, 2, 32, 7, 32, 2, 33, 7, 33,
    2, 34, 7, 34, 2, 35, 7, 35, 2, 36, 7, 36, 2, 37, 7, 37, 2, 38, 7, 38, 2, 39, 7, 39, 2, 40, 7,
    40, 2, 41, 7, 41, 2, 42, 7, 42, 2, 43, 7, 43, 2, 44, 7, 44, 2, 45, 7, 45, 2, 46, 7, 46, 2, 47,
    7, 47, 2, 48, 7, 48, 2, 49, 7, 49, 2, 50, 7, 50, 2, 51, 7, 51, 2, 52, 7, 52, 2, 53, 7, 53, 2,
    54, 7, 54, 2, 55, 7, 55, 2, 56, 7, 56, 2, 57, 7, 57, 2, 58, 7, 58, 2, 59, 7, 59, 2, 60, 7, 60,
    2, 61, 7, 61, 2, 62, 7, 62, 2, 63, 7, 63, 2, 64, 7, 64, 2, 65, 7, 65, 2, 66, 7, 66, 1, 0, 1, 0,
    1, 1, 1, 1, 1, 2, 1, 2, 1, 3, 1, 3, 1, 4, 1, 4, 1, 5, 1, 5, 1, 6, 1, 6, 1, 7, 1, 7, 1, 8, 1, 8,
    1, 9, 1, 9, 1, 10, 1, 10, 1, 11, 1, 11, 1, 12, 1, 12, 1, 12, 1, 13, 1, 13, 1, 14, 1, 14, 1, 14,
    1, 15, 1, 15, 1, 16, 1, 16, 1, 17, 1, 17, 1, 18, 1, 18, 1, 19, 1, 19, 1, 20, 1, 20, 1, 20, 1,
    21, 1, 21, 1, 21, 1, 22, 1, 22, 1, 22, 1, 23, 1, 23, 1, 24, 1, 24, 1, 24, 1, 25, 1, 25, 1, 25,
    1, 26, 1, 26, 1, 26, 1, 27, 1, 27, 1, 27, 1, 27, 1, 28, 1, 28, 1, 28, 1, 28, 1, 28, 1, 29, 1,
    29, 1, 29, 1, 29, 1, 29, 1, 29, 1, 30, 1, 30, 1, 30, 1, 30, 1, 30, 1, 31, 1, 31, 1, 31, 1, 31,
    3, 31, 222, 8, 31, 4, 31, 224, 8, 31, 11, 31, 12, 31, 225, 1, 31, 1, 31, 1, 32, 1, 32, 1, 32, 1,
    32, 5, 32, 234, 8, 32, 10, 32, 12, 32, 237, 9, 32, 1, 32, 1, 32, 1, 32, 1, 32, 1, 32, 5, 32,
    244, 8, 32, 10, 32, 12, 32, 247, 9, 32, 1, 32, 3, 32, 250, 8, 32, 1, 33, 1, 33, 1, 33, 1, 34, 1,
    34, 1, 34, 1, 34, 1, 34, 1, 34, 1, 34, 5, 34, 262, 8, 34, 10, 34, 12, 34, 265, 9, 34, 1, 34, 1,
    34, 1, 34, 1, 34, 1, 34, 1, 35, 1, 35, 1, 35, 1, 36, 1, 36, 1, 37, 1, 37, 5, 37, 279, 8, 37, 10,
    37, 12, 37, 282, 9, 37, 1, 38, 1, 38, 1, 39, 1, 39, 1, 40, 4, 40, 289, 8, 40, 11, 40, 12, 40,
    290, 1, 40, 1, 40, 4, 40, 295, 8, 40, 11, 40, 12, 40, 296, 3, 40, 299, 8, 40, 1, 41, 1, 41, 1,
    42, 1, 42, 1, 43, 1, 43, 1, 44, 1, 44, 1, 45, 1, 45, 1, 46, 1, 46, 1, 47, 1, 47, 1, 48, 1, 48,
    1, 49, 1, 49, 1, 50, 1, 50, 1, 51, 1, 51, 1, 52, 1, 52, 1, 53, 1, 53, 1, 54, 1, 54, 1, 55, 1,
    55, 1, 56, 1, 56, 1, 57, 1, 57, 1, 58, 1, 58, 1, 59, 1, 59, 1, 60, 1, 60, 1, 61, 1, 61, 1, 62,
    1, 62, 1, 63, 1, 63, 1, 64, 1, 64, 1, 65, 1, 65, 1, 66, 1, 66, 3, 235, 245, 263, 0, 67, 1, 1, 3,
    2, 5, 3, 7, 4, 9, 5, 11, 6, 13, 7, 15, 8, 17, 9, 19, 10, 21, 11, 23, 12, 25, 13, 27, 14, 29, 15,
    31, 16, 33, 17, 35, 18, 37, 19, 39, 20, 41, 21, 43, 22, 45, 23, 47, 24, 49, 25, 51, 26, 53, 27,
    55, 28, 57, 29, 59, 30, 61, 31, 63, 32, 65, 33, 67, 0, 69, 34, 71, 0, 73, 0, 75, 35, 77, 0, 79,
    0, 81, 36, 83, 0, 85, 0, 87, 0, 89, 0, 91, 0, 93, 0, 95, 0, 97, 0, 99, 0, 101, 0, 103, 0, 105,
    0, 107, 0, 109, 0, 111, 0, 113, 0, 115, 0, 117, 0, 119, 0, 121, 0, 123, 0, 125, 0, 127, 0, 129,
    0, 131, 0, 133, 0, 1, 0, 34, 3, 0, 9, 9, 12, 12, 32, 32, 2, 0, 10, 10, 13, 13, 2, 0, 34, 34, 92,
    92, 2, 0, 39, 39, 92, 92, 3, 0, 78, 78, 82, 82, 84, 84, 6, 0, 34, 34, 39, 39, 92, 92, 110, 110,
    114, 114, 116, 116, 5, 0, 36, 36, 65, 90, 97, 122, 304, 304, 8490, 8490, 8, 0, 35, 36, 46, 46,
    48, 58, 65, 90, 95, 95, 97, 122, 304, 304, 8490, 8490, 2, 0, 65, 65, 97, 97, 2, 0, 66, 66, 98,
    98, 2, 0, 67, 67, 99, 99, 2, 0, 68, 68, 100, 100, 2, 0, 69, 69, 101, 101, 2, 0, 70, 70, 102,
    102, 2, 0, 71, 71, 103, 103, 2, 0, 72, 72, 104, 104, 2, 0, 73, 73, 105, 105, 2, 0, 74, 74, 106,
    106, 2, 0, 75, 75, 107, 107, 2, 0, 76, 76, 108, 108, 2, 0, 77, 77, 109, 109, 2, 0, 78, 78, 110,
    110, 2, 0, 79, 79, 111, 111, 2, 0, 80, 80, 112, 112, 2, 0, 81, 81, 113, 113, 2, 0, 82, 82, 114,
    114, 2, 0, 83, 83, 115, 115, 2, 0, 84, 84, 116, 116, 2, 0, 85, 85, 117, 117, 2, 0, 86, 86, 118,
    118, 2, 0, 87, 87, 119, 119, 2, 0, 88, 88, 120, 120, 2, 0, 89, 89, 121, 121, 2, 0, 90, 90, 122,
    122, 336, 0, 1, 1, 0, 0, 0, 0, 3, 1, 0, 0, 0, 0, 5, 1, 0, 0, 0, 0, 7, 1, 0, 0, 0, 0, 9, 1, 0, 0,
    0, 0, 11, 1, 0, 0, 0, 0, 13, 1, 0, 0, 0, 0, 15, 1, 0, 0, 0, 0, 17, 1, 0, 0, 0, 0, 19, 1, 0, 0,
    0, 0, 21, 1, 0, 0, 0, 0, 23, 1, 0, 0, 0, 0, 25, 1, 0, 0, 0, 0, 27, 1, 0, 0, 0, 0, 29, 1, 0, 0,
    0, 0, 31, 1, 0, 0, 0, 0, 33, 1, 0, 0, 0, 0, 35, 1, 0, 0, 0, 0, 37, 1, 0, 0, 0, 0, 39, 1, 0, 0,
    0, 0, 41, 1, 0, 0, 0, 0, 43, 1, 0, 0, 0, 0, 45, 1, 0, 0, 0, 0, 47, 1, 0, 0, 0, 0, 49, 1, 0, 0,
    0, 0, 51, 1, 0, 0, 0, 0, 53, 1, 0, 0, 0, 0, 55, 1, 0, 0, 0, 0, 57, 1, 0, 0, 0, 0, 59, 1, 0, 0,
    0, 0, 61, 1, 0, 0, 0, 0, 63, 1, 0, 0, 0, 0, 65, 1, 0, 0, 0, 0, 69, 1, 0, 0, 0, 0, 75, 1, 0, 0,
    0, 0, 81, 1, 0, 0, 0, 1, 135, 1, 0, 0, 0, 3, 137, 1, 0, 0, 0, 5, 139, 1, 0, 0, 0, 7, 141, 1, 0,
    0, 0, 9, 143, 1, 0, 0, 0, 11, 145, 1, 0, 0, 0, 13, 147, 1, 0, 0, 0, 15, 149, 1, 0, 0, 0, 17,
    151, 1, 0, 0, 0, 19, 153, 1, 0, 0, 0, 21, 155, 1, 0, 0, 0, 23, 157, 1, 0, 0, 0, 25, 159, 1, 0,
    0, 0, 27, 162, 1, 0, 0, 0, 29, 164, 1, 0, 0, 0, 31, 167, 1, 0, 0, 0, 33, 169, 1, 0, 0, 0, 35,
    171, 1, 0, 0, 0, 37, 173, 1, 0, 0, 0, 39, 175, 1, 0, 0, 0, 41, 177, 1, 0, 0, 0, 43, 180, 1, 0,
    0, 0, 45, 183, 1, 0, 0, 0, 47, 186, 1, 0, 0, 0, 49, 188, 1, 0, 0, 0, 51, 191, 1, 0, 0, 0, 53,
    194, 1, 0, 0, 0, 55, 197, 1, 0, 0, 0, 57, 201, 1, 0, 0, 0, 59, 206, 1, 0, 0, 0, 61, 212, 1, 0,
    0, 0, 63, 223, 1, 0, 0, 0, 65, 249, 1, 0, 0, 0, 67, 251, 1, 0, 0, 0, 69, 254, 1, 0, 0, 0, 71,
    271, 1, 0, 0, 0, 73, 274, 1, 0, 0, 0, 75, 276, 1, 0, 0, 0, 77, 283, 1, 0, 0, 0, 79, 285, 1, 0,
    0, 0, 81, 288, 1, 0, 0, 0, 83, 300, 1, 0, 0, 0, 85, 302, 1, 0, 0, 0, 87, 304, 1, 0, 0, 0, 89,
    306, 1, 0, 0, 0, 91, 308, 1, 0, 0, 0, 93, 310, 1, 0, 0, 0, 95, 312, 1, 0, 0, 0, 97, 314, 1, 0,
    0, 0, 99, 316, 1, 0, 0, 0, 101, 318, 1, 0, 0, 0, 103, 320, 1, 0, 0, 0, 105, 322, 1, 0, 0, 0,
    107, 324, 1, 0, 0, 0, 109, 326, 1, 0, 0, 0, 111, 328, 1, 0, 0, 0, 113, 330, 1, 0, 0, 0, 115,
    332, 1, 0, 0, 0, 117, 334, 1, 0, 0, 0, 119, 336, 1, 0, 0, 0, 121, 338, 1, 0, 0, 0, 123, 340, 1,
    0, 0, 0, 125, 342, 1, 0, 0, 0, 127, 344, 1, 0, 0, 0, 129, 346, 1, 0, 0, 0, 131, 348, 1, 0, 0, 0,
    133, 350, 1, 0, 0, 0, 135, 136, 5, 40, 0, 0, 136, 2, 1, 0, 0, 0, 137, 138, 5, 41, 0, 0, 138, 4,
    1, 0, 0, 0, 139, 140, 5, 91, 0, 0, 140, 6, 1, 0, 0, 0, 141, 142, 5, 93, 0, 0, 142, 8, 1, 0, 0,
    0, 143, 144, 5, 58, 0, 0, 144, 10, 1, 0, 0, 0, 145, 146, 5, 44, 0, 0, 146, 12, 1, 0, 0, 0, 147,
    148, 5, 33, 0, 0, 148, 14, 1, 0, 0, 0, 149, 150, 5, 126, 0, 0, 150, 16, 1, 0, 0, 0, 151, 152, 5,
    47, 0, 0, 152, 18, 1, 0, 0, 0, 153, 154, 5, 43, 0, 0, 154, 20, 1, 0, 0, 0, 155, 156, 5, 45, 0,
    0, 156, 22, 1, 0, 0, 0, 157, 158, 5, 42, 0, 0, 158, 24, 1, 0, 0, 0, 159, 160, 5, 62, 0, 0, 160,
    161, 5, 61, 0, 0, 161, 26, 1, 0, 0, 0, 162, 163, 5, 62, 0, 0, 163, 28, 1, 0, 0, 0, 164, 165, 5,
    60, 0, 0, 165, 166, 5, 61, 0, 0, 166, 30, 1, 0, 0, 0, 167, 168, 5, 60, 0, 0, 168, 32, 1, 0, 0,
    0, 169, 170, 5, 59, 0, 0, 170, 34, 1, 0, 0, 0, 171, 172, 5, 46, 0, 0, 172, 36, 1, 0, 0, 0, 173,
    174, 5, 38, 0, 0, 174, 38, 1, 0, 0, 0, 175, 176, 5, 94, 0, 0, 176, 40, 1, 0, 0, 0, 177, 178, 5,
    61, 0, 0, 178, 179, 5, 62, 0, 0, 179, 42, 1, 0, 0, 0, 180, 181, 5, 124, 0, 0, 181, 182, 5, 124,
    0, 0, 182, 44, 1, 0, 0, 0, 183, 184, 5, 38, 0, 0, 184, 185, 5, 38, 0, 0, 185, 46, 1, 0, 0, 0,
    186, 187, 5, 61, 0, 0, 187, 48, 1, 0, 0, 0, 188, 189, 5, 61, 0, 0, 189, 190, 5, 61, 0, 0, 190,
    50, 1, 0, 0, 0, 191, 192, 5, 60, 0, 0, 192, 193, 5, 62, 0, 0, 193, 52, 1, 0, 0, 0, 194, 195, 5,
    33, 0, 0, 195, 196, 5, 61, 0, 0, 196, 54, 1, 0, 0, 0, 197, 198, 3, 109, 54, 0, 198, 199, 3, 111,
    55, 0, 199, 200, 3, 121, 60, 0, 200, 56, 1, 0, 0, 0, 201, 202, 3, 121, 60, 0, 202, 203, 3, 117,
    58, 0, 203, 204, 3, 123, 61, 0, 204, 205, 3, 91, 45, 0, 205, 58, 1, 0, 0, 0, 206, 207, 3, 93,
    46, 0, 207, 208, 3, 83, 41, 0, 208, 209, 3, 105, 52, 0, 209, 210, 3, 119, 59, 0, 210, 211, 3,
    91, 45, 0, 211, 60, 1, 0, 0, 0, 212, 213, 3, 109, 54, 0, 213, 214, 3, 123, 61, 0, 214, 215, 3,
    105, 52, 0, 215, 216, 3, 105, 52, 0, 216, 62, 1, 0, 0, 0, 217, 224, 7, 0, 0, 0, 218, 219, 5, 13,
    0, 0, 219, 222, 5, 10, 0, 0, 220, 222, 7, 1, 0, 0, 221, 218, 1, 0, 0, 0, 221, 220, 1, 0, 0, 0,
    222, 224, 1, 0, 0, 0, 223, 217, 1, 0, 0, 0, 223, 221, 1, 0, 0, 0, 224, 225, 1, 0, 0, 0, 225,
    223, 1, 0, 0, 0, 225, 226, 1, 0, 0, 0, 226, 227, 1, 0, 0, 0, 227, 228, 6, 31, 0, 0, 228, 64, 1,
    0, 0, 0, 229, 235, 5, 34, 0, 0, 230, 234, 3, 71, 35, 0, 231, 234, 3, 67, 33, 0, 232, 234, 8, 2,
    0, 0, 233, 230, 1, 0, 0, 0, 233, 231, 1, 0, 0, 0, 233, 232, 1, 0, 0, 0, 234, 237, 1, 0, 0, 0,
    235, 236, 1, 0, 0, 0, 235, 233, 1, 0, 0, 0, 236, 238, 1, 0, 0, 0, 237, 235, 1, 0, 0, 0, 238,
    250, 5, 34, 0, 0, 239, 245, 5, 39, 0, 0, 240, 244, 3, 71, 35, 0, 241, 244, 3, 67, 33, 0, 242,
    244, 8, 3, 0, 0, 243, 240, 1, 0, 0, 0, 243, 241, 1, 0, 0, 0, 243, 242, 1, 0, 0, 0, 244, 247, 1,
    0, 0, 0, 245, 246, 1, 0, 0, 0, 245, 243, 1, 0, 0, 0, 246, 248, 1, 0, 0, 0, 247, 245, 1, 0, 0, 0,
    248, 250, 5, 39, 0, 0, 249, 229, 1, 0, 0, 0, 249, 239, 1, 0, 0, 0, 250, 66, 1, 0, 0, 0, 251,
    252, 5, 92, 0, 0, 252, 253, 7, 4, 0, 0, 253, 68, 1, 0, 0, 0, 254, 255, 5, 47, 0, 0, 255, 256, 5,
    42, 0, 0, 256, 263, 1, 0, 0, 0, 257, 258, 5, 92, 0, 0, 258, 259, 5, 42, 0, 0, 259, 262, 5, 47,
    0, 0, 260, 262, 9, 0, 0, 0, 261, 257, 1, 0, 0, 0, 261, 260, 1, 0, 0, 0, 262, 265, 1, 0, 0, 0,
    263, 264, 1, 0, 0, 0, 263, 261, 1, 0, 0, 0, 264, 266, 1, 0, 0, 0, 265, 263, 1, 0, 0, 0, 266,
    267, 5, 42, 0, 0, 267, 268, 5, 47, 0, 0, 268, 269, 1, 0, 0, 0, 269, 270, 6, 34, 0, 0, 270, 70,
    1, 0, 0, 0, 271, 272, 5, 92, 0, 0, 272, 273, 7, 5, 0, 0, 273, 72, 1, 0, 0, 0, 274, 275, 2, 3,
    887, 0, 275, 74, 1, 0, 0, 0, 276, 280, 3, 77, 38, 0, 277, 279, 3, 79, 39, 0, 278, 277, 1, 0, 0,
    0, 279, 282, 1, 0, 0, 0, 280, 278, 1, 0, 0, 0, 280, 281, 1, 0, 0, 0, 281, 76, 1, 0, 0, 0, 282,
    280, 1, 0, 0, 0, 283, 284, 7, 6, 0, 0, 284, 78, 1, 0, 0, 0, 285, 286, 7, 7, 0, 0, 286, 80, 1, 0,
    0, 0, 287, 289, 2, 48, 57, 0, 288, 287, 1, 0, 0, 0, 289, 290, 1, 0, 0, 0, 290, 288, 1, 0, 0, 0,
    290, 291, 1, 0, 0, 0, 291, 298, 1, 0, 0, 0, 292, 294, 3, 35, 17, 0, 293, 295, 2, 48, 57, 0, 294,
    293, 1, 0, 0, 0, 295, 296, 1, 0, 0, 0, 296, 294, 1, 0, 0, 0, 296, 297, 1, 0, 0, 0, 297, 299, 1,
    0, 0, 0, 298, 292, 1, 0, 0, 0, 298, 299, 1, 0, 0, 0, 299, 82, 1, 0, 0, 0, 300, 301, 7, 8, 0, 0,
    301, 84, 1, 0, 0, 0, 302, 303, 7, 9, 0, 0, 303, 86, 1, 0, 0, 0, 304, 305, 7, 10, 0, 0, 305, 88,
    1, 0, 0, 0, 306, 307, 7, 11, 0, 0, 307, 90, 1, 0, 0, 0, 308, 309, 7, 12, 0, 0, 309, 92, 1, 0, 0,
    0, 310, 311, 7, 13, 0, 0, 311, 94, 1, 0, 0, 0, 312, 313, 7, 14, 0, 0, 313, 96, 1, 0, 0, 0, 314,
    315, 7, 15, 0, 0, 315, 98, 1, 0, 0, 0, 316, 317, 7, 16, 0, 0, 317, 100, 1, 0, 0, 0, 318, 319, 7,
    17, 0, 0, 319, 102, 1, 0, 0, 0, 320, 321, 7, 18, 0, 0, 321, 104, 1, 0, 0, 0, 322, 323, 7, 19, 0,
    0, 323, 106, 1, 0, 0, 0, 324, 325, 7, 20, 0, 0, 325, 108, 1, 0, 0, 0, 326, 327, 7, 21, 0, 0,
    327, 110, 1, 0, 0, 0, 328, 329, 7, 22, 0, 0, 329, 112, 1, 0, 0, 0, 330, 331, 7, 23, 0, 0, 331,
    114, 1, 0, 0, 0, 332, 333, 7, 24, 0, 0, 333, 116, 1, 0, 0, 0, 334, 335, 7, 25, 0, 0, 335, 118,
    1, 0, 0, 0, 336, 337, 7, 26, 0, 0, 337, 120, 1, 0, 0, 0, 338, 339, 7, 27, 0, 0, 339, 122, 1, 0,
    0, 0, 340, 341, 7, 28, 0, 0, 341, 124, 1, 0, 0, 0, 342, 343, 7, 29, 0, 0, 343, 126, 1, 0, 0, 0,
    344, 345, 7, 30, 0, 0, 345, 128, 1, 0, 0, 0, 346, 347, 7, 31, 0, 0, 347, 130, 1, 0, 0, 0, 348,
    349, 7, 32, 0, 0, 349, 132, 1, 0, 0, 0, 350, 351, 7, 33, 0, 0, 351, 134, 1, 0, 0, 0, 15, 0, 221,
    223, 225, 233, 235, 243, 245, 249, 261, 263, 280, 290, 296, 298, 1, 6, 0, 0,
  ],
  Pn = new E.atn.ATNDeserializer().deserialize($n),
  Jn = Pn.decisionToState.map((i, t) => new E.dfa.DFA(i, t)),
  m = class extends E.Lexer {
    constructor(t) {
      (super(t),
        (this._interp = new E.atn.LexerATNSimulator(
          this,
          Pn,
          Jn,
          new E.atn.PredictionContextCache()
        )));
    }
  };
(A(m, 'grammarFileName', 'Formula.g4'),
  A(m, 'channelNames', ['DEFAULT_TOKEN_CHANNEL', 'HIDDEN']),
  A(m, 'modeNames', ['DEFAULT_MODE']),
  A(m, 'literalNames', [
    null,
    "'('",
    "')'",
    "'['",
    "']'",
    "':'",
    "','",
    "'!'",
    "'~'",
    "'/'",
    "'+'",
    "'-'",
    "'*'",
    "'>='",
    "'>'",
    "'<='",
    "'<'",
    "';'",
    "'.'",
    "'&'",
    "'^'",
    "'=>'",
    "'||'",
    "'&&'",
    "'='",
    "'=='",
    "'<>'",
    "'!='",
  ]),
  A(m, 'symbolicNames', [
    null,
    'LPAREN',
    'RPAREN',
    'LSQUAREBRACKET',
    'RSQUAREBRACKET',
    'COLON',
    'COMMA',
    'BANG',
    'BNOT',
    'DIV',
    'PLUS',
    'MINUS',
    'STAR',
    'GE',
    'GT',
    'LE',
    'LT',
    'SEMI',
    'DOT',
    'CONCAT',
    'EXPONENT',
    'MAPTO',
    'INFIX_OR',
    'INFIX_AND',
    'EQUAL',
    'EQUAL2',
    'NOT_EQUAL',
    'NOT_EQUAL2',
    'NOT',
    'TRUE',
    'FALSE',
    'NULL',
    'WS',
    'STRING_LITERAL',
    'COMMENT',
    'IDENT',
    'NUMBER',
  ]),
  A(m, 'ruleNames', [
    'LPAREN',
    'RPAREN',
    'LSQUAREBRACKET',
    'RSQUAREBRACKET',
    'COLON',
    'COMMA',
    'BANG',
    'BNOT',
    'DIV',
    'PLUS',
    'MINUS',
    'STAR',
    'GE',
    'GT',
    'LE',
    'LT',
    'SEMI',
    'DOT',
    'CONCAT',
    'EXPONENT',
    'MAPTO',
    'INFIX_OR',
    'INFIX_AND',
    'EQUAL',
    'EQUAL2',
    'NOT_EQUAL',
    'NOT_EQUAL2',
    'NOT',
    'TRUE',
    'FALSE',
    'NULL',
    'WS',
    'STRING_LITERAL',
    'CAPITALIZED_ESC',
    'COMMENT',
    'ESC',
    'VOCAB',
    'IDENT',
    'IDENT_START_CHAR',
    'IDENT_CHAR',
    'NUMBER',
    'A',
    'B',
    'C',
    'D',
    'E',
    'F',
    'G',
    'H',
    'I',
    'J',
    'K',
    'L',
    'M',
    'N',
    'O',
    'P',
    'Q',
    'R',
    'S',
    'T',
    'U',
    'V',
    'W',
    'X',
    'Y',
    'Z',
  ]));
m.EOF = E.Token.EOF;
m.LPAREN = 1;
m.RPAREN = 2;
m.LSQUAREBRACKET = 3;
m.RSQUAREBRACKET = 4;
m.COLON = 5;
m.COMMA = 6;
m.BANG = 7;
m.BNOT = 8;
m.DIV = 9;
m.PLUS = 10;
m.MINUS = 11;
m.STAR = 12;
m.GE = 13;
m.GT = 14;
m.LE = 15;
m.LT = 16;
m.SEMI = 17;
m.DOT = 18;
m.CONCAT = 19;
m.EXPONENT = 20;
m.MAPTO = 21;
m.INFIX_OR = 22;
m.INFIX_AND = 23;
m.EQUAL = 24;
m.EQUAL2 = 25;
m.NOT_EQUAL = 26;
m.NOT_EQUAL2 = 27;
m.NOT = 28;
m.TRUE = 29;
m.FALSE = 30;
m.NULL = 31;
m.WS = 32;
m.STRING_LITERAL = 33;
m.COMMENT = 34;
m.IDENT = 35;
m.NUMBER = 36;
var Zn = [
    4, 1, 48, 205, 2, 0, 7, 0, 2, 1, 7, 1, 2, 2, 7, 2, 2, 3, 7, 3, 2, 4, 7, 4, 2, 5, 7, 5, 2, 6, 7,
    6, 2, 7, 7, 7, 2, 8, 7, 8, 2, 9, 7, 9, 2, 10, 7, 10, 2, 11, 7, 11, 2, 12, 7, 12, 2, 13, 7, 13,
    2, 14, 7, 14, 2, 15, 7, 15, 2, 16, 7, 16, 2, 17, 7, 17, 2, 18, 7, 18, 2, 19, 7, 19, 1, 0, 1, 0,
    1, 0, 1, 1, 1, 1, 1, 2, 1, 2, 1, 2, 1, 2, 3, 2, 50, 8, 2, 1, 3, 1, 3, 1, 4, 1, 4, 1, 4, 1, 4, 1,
    4, 1, 4, 1, 4, 1, 4, 5, 4, 62, 8, 4, 10, 4, 12, 4, 65, 9, 4, 1, 4, 1, 4, 1, 4, 1, 4, 1, 4, 1, 4,
    1, 4, 1, 4, 1, 4, 1, 4, 1, 4, 1, 4, 5, 4, 79, 8, 4, 10, 4, 12, 4, 82, 9, 4, 1, 4, 1, 4, 3, 4,
    86, 8, 4, 1, 5, 1, 5, 1, 6, 1, 6, 1, 6, 5, 6, 93, 8, 6, 10, 6, 12, 6, 96, 9, 6, 1, 7, 1, 7, 1,
    7, 5, 7, 101, 8, 7, 10, 7, 12, 7, 104, 9, 7, 1, 8, 1, 8, 1, 8, 5, 8, 109, 8, 8, 10, 8, 12, 8,
    112, 9, 8, 1, 9, 1, 9, 1, 9, 5, 9, 117, 8, 9, 10, 9, 12, 9, 120, 9, 9, 1, 10, 1, 10, 1, 10, 5,
    10, 125, 8, 10, 10, 10, 12, 10, 128, 9, 10, 1, 11, 1, 11, 1, 11, 5, 11, 133, 8, 11, 10, 11, 12,
    11, 136, 9, 11, 1, 12, 1, 12, 1, 12, 5, 12, 141, 8, 12, 10, 12, 12, 12, 144, 9, 12, 1, 13, 1,
    13, 1, 13, 1, 13, 1, 13, 1, 13, 1, 13, 1, 13, 1, 13, 3, 13, 155, 8, 13, 1, 14, 1, 14, 1, 14, 1,
    14, 1, 14, 1, 14, 1, 14, 1, 14, 1, 14, 1, 14, 3, 14, 167, 8, 14, 1, 15, 1, 15, 1, 15, 1, 15, 1,
    15, 5, 15, 174, 8, 15, 10, 15, 12, 15, 177, 9, 15, 3, 15, 179, 8, 15, 1, 15, 1, 15, 1, 16, 1,
    16, 1, 16, 1, 17, 1, 17, 1, 17, 3, 17, 189, 8, 17, 1, 18, 1, 18, 4, 18, 193, 8, 18, 11, 18, 12,
    18, 194, 1, 19, 1, 19, 1, 19, 1, 19, 1, 19, 1, 19, 3, 19, 203, 8, 19, 1, 19, 0, 0, 20, 0, 2, 4,
    6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 0, 4, 1, 0, 24, 27, 1, 0, 13,
    16, 2, 0, 10, 11, 19, 19, 2, 0, 9, 9, 12, 12, 211, 0, 40, 1, 0, 0, 0, 2, 43, 1, 0, 0, 0, 4, 49,
    1, 0, 0, 0, 6, 51, 1, 0, 0, 0, 8, 85, 1, 0, 0, 0, 10, 87, 1, 0, 0, 0, 12, 89, 1, 0, 0, 0, 14,
    97, 1, 0, 0, 0, 16, 105, 1, 0, 0, 0, 18, 113, 1, 0, 0, 0, 20, 121, 1, 0, 0, 0, 22, 129, 1, 0, 0,
    0, 24, 137, 1, 0, 0, 0, 26, 154, 1, 0, 0, 0, 28, 166, 1, 0, 0, 0, 30, 168, 1, 0, 0, 0, 32, 182,
    1, 0, 0, 0, 34, 188, 1, 0, 0, 0, 36, 190, 1, 0, 0, 0, 38, 202, 1, 0, 0, 0, 40, 41, 3, 10, 5, 0,
    41, 42, 5, 0, 0, 1, 42, 1, 1, 0, 0, 0, 43, 44, 5, 35, 0, 0, 44, 3, 1, 0, 0, 0, 45, 50, 5, 36, 0,
    0, 46, 47, 5, 33, 0, 0, 47, 50, 4, 2, 0, 1, 48, 50, 3, 6, 3, 0, 49, 45, 1, 0, 0, 0, 49, 46, 1,
    0, 0, 0, 49, 48, 1, 0, 0, 0, 50, 5, 1, 0, 0, 0, 51, 52, 3, 8, 4, 0, 52, 7, 1, 0, 0, 0, 53, 54,
    5, 3, 0, 0, 54, 55, 5, 35, 0, 0, 55, 56, 5, 24, 0, 0, 56, 63, 3, 10, 5, 0, 57, 58, 5, 6, 0, 0,
    58, 59, 5, 35, 0, 0, 59, 60, 5, 24, 0, 0, 60, 62, 3, 10, 5, 0, 61, 57, 1, 0, 0, 0, 62, 65, 1, 0,
    0, 0, 63, 61, 1, 0, 0, 0, 63, 64, 1, 0, 0, 0, 64, 66, 1, 0, 0, 0, 65, 63, 1, 0, 0, 0, 66, 67, 5,
    4, 0, 0, 67, 86, 1, 0, 0, 0, 68, 69, 5, 3, 0, 0, 69, 70, 5, 33, 0, 0, 70, 71, 4, 4, 1, 1, 71,
    72, 5, 24, 0, 0, 72, 80, 3, 10, 5, 0, 73, 74, 5, 6, 0, 0, 74, 75, 5, 33, 0, 0, 75, 76, 4, 4, 2,
    1, 76, 77, 5, 24, 0, 0, 77, 79, 3, 10, 5, 0, 78, 73, 1, 0, 0, 0, 79, 82, 1, 0, 0, 0, 80, 78, 1,
    0, 0, 0, 80, 81, 1, 0, 0, 0, 81, 83, 1, 0, 0, 0, 82, 80, 1, 0, 0, 0, 83, 84, 5, 4, 0, 0, 84, 86,
    1, 0, 0, 0, 85, 53, 1, 0, 0, 0, 85, 68, 1, 0, 0, 0, 86, 9, 1, 0, 0, 0, 87, 88, 3, 12, 6, 0, 88,
    11, 1, 0, 0, 0, 89, 94, 3, 14, 7, 0, 90, 91, 5, 22, 0, 0, 91, 93, 3, 14, 7, 0, 92, 90, 1, 0, 0,
    0, 93, 96, 1, 0, 0, 0, 94, 92, 1, 0, 0, 0, 94, 95, 1, 0, 0, 0, 95, 13, 1, 0, 0, 0, 96, 94, 1, 0,
    0, 0, 97, 102, 3, 16, 8, 0, 98, 99, 5, 23, 0, 0, 99, 101, 3, 16, 8, 0, 100, 98, 1, 0, 0, 0, 101,
    104, 1, 0, 0, 0, 102, 100, 1, 0, 0, 0, 102, 103, 1, 0, 0, 0, 103, 15, 1, 0, 0, 0, 104, 102, 1,
    0, 0, 0, 105, 110, 3, 18, 9, 0, 106, 107, 7, 0, 0, 0, 107, 109, 3, 18, 9, 0, 108, 106, 1, 0, 0,
    0, 109, 112, 1, 0, 0, 0, 110, 108, 1, 0, 0, 0, 110, 111, 1, 0, 0, 0, 111, 17, 1, 0, 0, 0, 112,
    110, 1, 0, 0, 0, 113, 118, 3, 20, 10, 0, 114, 115, 7, 1, 0, 0, 115, 117, 3, 20, 10, 0, 116, 114,
    1, 0, 0, 0, 117, 120, 1, 0, 0, 0, 118, 116, 1, 0, 0, 0, 118, 119, 1, 0, 0, 0, 119, 19, 1, 0, 0,
    0, 120, 118, 1, 0, 0, 0, 121, 126, 3, 22, 11, 0, 122, 123, 7, 2, 0, 0, 123, 125, 3, 22, 11, 0,
    124, 122, 1, 0, 0, 0, 125, 128, 1, 0, 0, 0, 126, 124, 1, 0, 0, 0, 126, 127, 1, 0, 0, 0, 127, 21,
    1, 0, 0, 0, 128, 126, 1, 0, 0, 0, 129, 134, 3, 24, 12, 0, 130, 131, 5, 20, 0, 0, 131, 133, 3,
    24, 12, 0, 132, 130, 1, 0, 0, 0, 133, 136, 1, 0, 0, 0, 134, 132, 1, 0, 0, 0, 134, 135, 1, 0, 0,
    0, 135, 23, 1, 0, 0, 0, 136, 134, 1, 0, 0, 0, 137, 142, 3, 26, 13, 0, 138, 139, 7, 3, 0, 0, 139,
    141, 3, 26, 13, 0, 140, 138, 1, 0, 0, 0, 141, 144, 1, 0, 0, 0, 142, 140, 1, 0, 0, 0, 142, 143,
    1, 0, 0, 0, 143, 25, 1, 0, 0, 0, 144, 142, 1, 0, 0, 0, 145, 155, 3, 28, 14, 0, 146, 147, 5, 10,
    0, 0, 147, 155, 3, 26, 13, 0, 148, 149, 5, 11, 0, 0, 149, 155, 3, 26, 13, 0, 150, 151, 5, 28, 0,
    0, 151, 155, 3, 26, 13, 0, 152, 153, 5, 7, 0, 0, 153, 155, 3, 26, 13, 0, 154, 145, 1, 0, 0, 0,
    154, 146, 1, 0, 0, 0, 154, 148, 1, 0, 0, 0, 154, 150, 1, 0, 0, 0, 154, 152, 1, 0, 0, 0, 155, 27,
    1, 0, 0, 0, 156, 167, 3, 34, 17, 0, 157, 167, 3, 4, 2, 0, 158, 167, 5, 29, 0, 0, 159, 167, 5,
    30, 0, 0, 160, 167, 5, 31, 0, 0, 161, 162, 5, 1, 0, 0, 162, 163, 3, 12, 6, 0, 163, 164, 5, 2, 0,
    0, 164, 167, 1, 0, 0, 0, 165, 167, 3, 30, 15, 0, 166, 156, 1, 0, 0, 0, 166, 157, 1, 0, 0, 0,
    166, 158, 1, 0, 0, 0, 166, 159, 1, 0, 0, 0, 166, 160, 1, 0, 0, 0, 166, 161, 1, 0, 0, 0, 166,
    165, 1, 0, 0, 0, 167, 29, 1, 0, 0, 0, 168, 169, 5, 35, 0, 0, 169, 178, 5, 1, 0, 0, 170, 175, 3,
    10, 5, 0, 171, 172, 5, 6, 0, 0, 172, 174, 3, 10, 5, 0, 173, 171, 1, 0, 0, 0, 174, 177, 1, 0, 0,
    0, 175, 173, 1, 0, 0, 0, 175, 176, 1, 0, 0, 0, 176, 179, 1, 0, 0, 0, 177, 175, 1, 0, 0, 0, 178,
    170, 1, 0, 0, 0, 178, 179, 1, 0, 0, 0, 179, 180, 1, 0, 0, 0, 180, 181, 5, 2, 0, 0, 181, 31, 1,
    0, 0, 0, 182, 183, 3, 34, 17, 0, 183, 184, 5, 0, 0, 1, 184, 33, 1, 0, 0, 0, 185, 189, 3, 2, 1,
    0, 186, 187, 4, 17, 3, 0, 187, 189, 3, 36, 18, 0, 188, 185, 1, 0, 0, 0, 188, 186, 1, 0, 0, 0,
    189, 35, 1, 0, 0, 0, 190, 192, 3, 2, 1, 0, 191, 193, 3, 38, 19, 0, 192, 191, 1, 0, 0, 0, 193,
    194, 1, 0, 0, 0, 194, 192, 1, 0, 0, 0, 194, 195, 1, 0, 0, 0, 195, 37, 1, 0, 0, 0, 196, 197, 5,
    3, 0, 0, 197, 198, 3, 10, 5, 0, 198, 199, 5, 4, 0, 0, 199, 203, 1, 0, 0, 0, 200, 201, 5, 18, 0,
    0, 201, 203, 5, 35, 0, 0, 202, 196, 1, 0, 0, 0, 202, 200, 1, 0, 0, 0, 203, 39, 1, 0, 0, 0, 18,
    49, 63, 80, 85, 94, 102, 110, 118, 126, 134, 142, 154, 166, 175, 178, 188, 194, 202,
  ],
  Dn = new E.atn.ATNDeserializer().deserialize(Zn),
  ts = Dn.decisionToState.map((i, t) => new E.dfa.DFA(i, t)),
  es = new E.atn.PredictionContextCache(),
  x = class x extends E.Parser {
    constructor(t) {
      (super(t),
        (this._interp = new E.atn.ParserATNSimulator(this, Dn, ts, es)),
        (this.ruleNames = x.ruleNames),
        (this.literalNames = x.literalNames),
        (this.symbolicNames = x.symbolicNames));
    }
    sempred(t, e, n) {
      switch (e) {
        case 2:
          return this.constant_sempred(t, n);
        case 4:
          return this.map_content_sempred(t, n);
        case 17:
          return this.fieldReference_sempred(t, n);
        default:
          throw 'No predicate with index:' + e;
      }
    }
    constant_sempred(t, e) {
      switch (e) {
        case 0:
          return !/[\r\n]/.test((t._STRING_LITERAL == null ? null : t._STRING_LITERAL.text) ?? '');
        default:
          throw 'No predicate with index:' + e;
      }
    }
    map_content_sempred(t, e) {
      switch (e) {
        case 1:
          return !/[\r\n]/.test((t.s1 == null ? null : t.s1.text) ?? '');
        case 2:
          return !/[\r\n]/.test((t.s2 == null ? null : t.s2.text) ?? '');
        default:
          throw 'No predicate with index:' + e;
      }
    }
    fieldReference_sempred(t, e) {
      switch (e) {
        case 3:
          return this.allowSubscripts;
        default:
          throw 'No predicate with index:' + e;
      }
    }
    formula() {
      let t = new Ue(this, this._ctx, this.state);
      this.enterRule(t, 0, x.RULE_formula);
      try {
        (this.enterOuterAlt(t, 1),
          (this.state = 40),
          this.expression(),
          (this.state = 41),
          this.match(x.EOF));
      } catch (e) {
        if (e instanceof E.error.RecognitionException)
          ((t.exception = e),
            this._errHandler.reportError(this, e),
            this._errHandler.recover(this, e));
        else throw e;
      } finally {
        this.exitRule();
      }
      return t;
    }
    fieldReferenceLiteral() {
      let t = new Lt(this, this._ctx, this.state);
      this.enterRule(t, 2, x.RULE_fieldReferenceLiteral);
      try {
        (this.enterOuterAlt(t, 1), (this.state = 43), this.match(x.IDENT));
      } catch (e) {
        if (e instanceof E.error.RecognitionException)
          ((t.exception = e),
            this._errHandler.reportError(this, e),
            this._errHandler.recover(this, e));
        else throw e;
      } finally {
        this.exitRule();
      }
      return t;
    }
    constant() {
      let t = new re(this, this._ctx, this.state);
      this.enterRule(t, 4, x.RULE_constant);
      try {
        switch (((this.state = 49), this._errHandler.sync(this), this._input.LA(1))) {
          case 36:
            (this.enterOuterAlt(t, 1), (this.state = 45), this.match(x.NUMBER));
            break;
          case 33:
            if (
              (this.enterOuterAlt(t, 2),
              (this.state = 46),
              (t._STRING_LITERAL = this.match(x.STRING_LITERAL)),
              (this.state = 47),
              /[\r\n]/.test((t._STRING_LITERAL == null ? null : t._STRING_LITERAL.text) ?? ''))
            )
              throw new E.error.FailedPredicateException(
                this,
                ' !/[\\r\\n]/.test($STRING_LITERAL.text ?? "") '
              );
            break;
          case 3:
            (this.enterOuterAlt(t, 3), (this.state = 48), this.map());
            break;
          default:
            throw new E.error.NoViableAltException(this);
        }
      } catch (e) {
        if (e instanceof E.error.RecognitionException)
          ((t.exception = e),
            this._errHandler.reportError(this, e),
            this._errHandler.recover(this, e));
        else throw e;
      } finally {
        this.exitRule();
      }
      return t;
    }
    map() {
      let t = new ie(this, this._ctx, this.state);
      this.enterRule(t, 6, x.RULE_map);
      try {
        (this.enterOuterAlt(t, 1), (this.state = 51), this.map_content());
      } catch (e) {
        if (e instanceof E.error.RecognitionException)
          ((t.exception = e),
            this._errHandler.reportError(this, e),
            this._errHandler.recover(this, e));
        else throw e;
      } finally {
        this.exitRule();
      }
      return t;
    }
    map_content() {
      let t = new xt(this, this._ctx, this.state);
      this.enterRule(t, 8, x.RULE_map_content);
      var e = 0;
      try {
        ((this.state = 85), this._errHandler.sync(this));
        var n = this._interp.adaptivePredict(this._input, 3, this._ctx);
        switch (n) {
          case 1:
            for (
              t = new Me(this, t),
                this.enterOuterAlt(t, 1),
                this.state = 53,
                this.match(x.LSQUAREBRACKET),
                this.state = 54,
                this.match(x.IDENT),
                this.state = 55,
                this.match(x.EQUAL),
                this.state = 56,
                this.expression(),
                this.state = 63,
                this._errHandler.sync(this),
                e = this._input.LA(1);
              e === 6;
            )
              ((this.state = 57),
                this.match(x.COMMA),
                (this.state = 58),
                this.match(x.IDENT),
                (this.state = 59),
                this.match(x.EQUAL),
                (this.state = 60),
                this.expression(),
                (this.state = 65),
                this._errHandler.sync(this),
                (e = this._input.LA(1)));
            ((this.state = 66), this.match(x.RSQUAREBRACKET));
            break;
          case 2:
            if (
              ((t = new He(this, t)),
              this.enterOuterAlt(t, 2),
              (this.state = 68),
              this.match(x.LSQUAREBRACKET),
              (this.state = 69),
              (t.s1 = this.match(x.STRING_LITERAL)),
              (this.state = 70),
              /[\r\n]/.test((t.s1 == null ? null : t.s1.text) ?? ''))
            )
              throw new E.error.FailedPredicateException(
                this,
                ' !/[\\r\\n]/.test($s1.text ?? "") '
              );
            for (
              this.state = 71,
                this.match(x.EQUAL),
                this.state = 72,
                this.expression(),
                this.state = 80,
                this._errHandler.sync(this),
                e = this._input.LA(1);
              e === 6;
            ) {
              if (
                ((this.state = 73),
                this.match(x.COMMA),
                (this.state = 74),
                (t.s2 = this.match(x.STRING_LITERAL)),
                (this.state = 75),
                /[\r\n]/.test((t.s2 == null ? null : t.s2.text) ?? ''))
              )
                throw new E.error.FailedPredicateException(
                  this,
                  ' !/[\\r\\n]/.test($s2.text ?? "") '
                );
              ((this.state = 76),
                this.match(x.EQUAL),
                (this.state = 77),
                this.expression(),
                (this.state = 82),
                this._errHandler.sync(this),
                (e = this._input.LA(1)));
            }
            ((this.state = 83), this.match(x.RSQUAREBRACKET));
            break;
        }
      } catch (s) {
        if (s instanceof E.error.RecognitionException)
          ((t.exception = s),
            this._errHandler.reportError(this, s),
            this._errHandler.recover(this, s));
        else throw s;
      } finally {
        this.exitRule();
      }
      return t;
    }
    expression() {
      let t = new z(this, this._ctx, this.state);
      this.enterRule(t, 10, x.RULE_expression);
      try {
        (this.enterOuterAlt(t, 1), (this.state = 87), this.logicalOrExpression());
      } catch (e) {
        if (e instanceof E.error.RecognitionException)
          ((t.exception = e),
            this._errHandler.reportError(this, e),
            this._errHandler.recover(this, e));
        else throw e;
      } finally {
        this.exitRule();
      }
      return t;
    }
    logicalOrExpression() {
      let t = new It(this, this._ctx, this.state);
      this.enterRule(t, 12, x.RULE_logicalOrExpression);
      var e = 0;
      try {
        for (
          this.enterOuterAlt(t, 1),
            this.state = 89,
            this.logicalAndExpression(),
            this.state = 94,
            this._errHandler.sync(this),
            e = this._input.LA(1);
          e === 22;
        )
          ((this.state = 90),
            this.match(x.INFIX_OR),
            (this.state = 91),
            this.logicalAndExpression(),
            (this.state = 96),
            this._errHandler.sync(this),
            (e = this._input.LA(1)));
      } catch (n) {
        if (n instanceof E.error.RecognitionException)
          ((t.exception = n),
            this._errHandler.reportError(this, n),
            this._errHandler.recover(this, n));
        else throw n;
      } finally {
        this.exitRule();
      }
      return t;
    }
    logicalAndExpression() {
      let t = new yt(this, this._ctx, this.state);
      this.enterRule(t, 14, x.RULE_logicalAndExpression);
      var e = 0;
      try {
        for (
          this.enterOuterAlt(t, 1),
            this.state = 97,
            this.equalityExpression(),
            this.state = 102,
            this._errHandler.sync(this),
            e = this._input.LA(1);
          e === 23;
        )
          ((this.state = 98),
            this.match(x.INFIX_AND),
            (this.state = 99),
            this.equalityExpression(),
            (this.state = 104),
            this._errHandler.sync(this),
            (e = this._input.LA(1)));
      } catch (n) {
        if (n instanceof E.error.RecognitionException)
          ((t.exception = n),
            this._errHandler.reportError(this, n),
            this._errHandler.recover(this, n));
        else throw n;
      } finally {
        this.exitRule();
      }
      return t;
    }
    equalityExpression() {
      let t = new Ot(this, this._ctx, this.state);
      this.enterRule(t, 16, x.RULE_equalityExpression);
      var e = 0;
      try {
        for (
          this.enterOuterAlt(t, 1),
            this.state = 105,
            this.relationalExpression(),
            this.state = 110,
            this._errHandler.sync(this),
            e = this._input.LA(1);
          !(e & -32) && (1 << e) & 251658240;
        )
          ((this.state = 106),
            (e = this._input.LA(1)),
            !(e & -32) && (1 << e) & 251658240
              ? (this._errHandler.reportMatch(this), this.consume())
              : this._errHandler.recoverInline(this),
            (this.state = 107),
            this.relationalExpression(),
            (this.state = 112),
            this._errHandler.sync(this),
            (e = this._input.LA(1)));
      } catch (n) {
        if (n instanceof E.error.RecognitionException)
          ((t.exception = n),
            this._errHandler.reportError(this, n),
            this._errHandler.recover(this, n));
        else throw n;
      } finally {
        this.exitRule();
      }
      return t;
    }
    relationalExpression() {
      let t = new kt(this, this._ctx, this.state);
      this.enterRule(t, 18, x.RULE_relationalExpression);
      var e = 0;
      try {
        for (
          this.enterOuterAlt(t, 1),
            this.state = 113,
            this.additiveExpression(),
            this.state = 118,
            this._errHandler.sync(this),
            e = this._input.LA(1);
          !(e & -32) && (1 << e) & 122880;
        )
          ((this.state = 114),
            (e = this._input.LA(1)),
            !(e & -32) && (1 << e) & 122880
              ? (this._errHandler.reportMatch(this), this.consume())
              : this._errHandler.recoverInline(this),
            (this.state = 115),
            this.additiveExpression(),
            (this.state = 120),
            this._errHandler.sync(this),
            (e = this._input.LA(1)));
      } catch (n) {
        if (n instanceof E.error.RecognitionException)
          ((t.exception = n),
            this._errHandler.reportError(this, n),
            this._errHandler.recover(this, n));
        else throw n;
      } finally {
        this.exitRule();
      }
      return t;
    }
    additiveExpression() {
      let t = new wt(this, this._ctx, this.state);
      this.enterRule(t, 20, x.RULE_additiveExpression);
      var e = 0;
      try {
        for (
          this.enterOuterAlt(t, 1),
            this.state = 121,
            this.multiplicativeExpression(),
            this.state = 126,
            this._errHandler.sync(this),
            e = this._input.LA(1);
          !(e & -32) && (1 << e) & 527360;
        )
          ((this.state = 122),
            (e = this._input.LA(1)),
            !(e & -32) && (1 << e) & 527360
              ? (this._errHandler.reportMatch(this), this.consume())
              : this._errHandler.recoverInline(this),
            (this.state = 123),
            this.multiplicativeExpression(),
            (this.state = 128),
            this._errHandler.sync(this),
            (e = this._input.LA(1)));
      } catch (n) {
        if (n instanceof E.error.RecognitionException)
          ((t.exception = n),
            this._errHandler.reportError(this, n),
            this._errHandler.recover(this, n));
        else throw n;
      } finally {
        this.exitRule();
      }
      return t;
    }
    multiplicativeExpression() {
      let t = new Pt(this, this._ctx, this.state);
      this.enterRule(t, 22, x.RULE_multiplicativeExpression);
      var e = 0;
      try {
        for (
          this.enterOuterAlt(t, 1),
            this.state = 129,
            this.exponentExpression(),
            this.state = 134,
            this._errHandler.sync(this),
            e = this._input.LA(1);
          e === 20;
        )
          ((this.state = 130),
            this.match(x.EXPONENT),
            (this.state = 131),
            this.exponentExpression(),
            (this.state = 136),
            this._errHandler.sync(this),
            (e = this._input.LA(1)));
      } catch (n) {
        if (n instanceof E.error.RecognitionException)
          ((t.exception = n),
            this._errHandler.reportError(this, n),
            this._errHandler.recover(this, n));
        else throw n;
      } finally {
        this.exitRule();
      }
      return t;
    }
    exponentExpression() {
      let t = new Dt(this, this._ctx, this.state);
      this.enterRule(t, 24, x.RULE_exponentExpression);
      var e = 0;
      try {
        for (
          this.enterOuterAlt(t, 1),
            this.state = 137,
            this.unaryExpression(),
            this.state = 142,
            this._errHandler.sync(this),
            e = this._input.LA(1);
          e === 9 || e === 12;
        )
          ((this.state = 138),
            (e = this._input.LA(1)),
            e === 9 || e === 12
              ? (this._errHandler.reportMatch(this), this.consume())
              : this._errHandler.recoverInline(this),
            (this.state = 139),
            this.unaryExpression(),
            (this.state = 144),
            this._errHandler.sync(this),
            (e = this._input.LA(1)));
      } catch (n) {
        if (n instanceof E.error.RecognitionException)
          ((t.exception = n),
            this._errHandler.reportError(this, n),
            this._errHandler.recover(this, n));
        else throw n;
      } finally {
        this.exitRule();
      }
      return t;
    }
    unaryExpression() {
      let t = new b(this, this._ctx, this.state);
      this.enterRule(t, 26, x.RULE_unaryExpression);
      try {
        ((this.state = 154), this._errHandler.sync(this));
        var e = this._interp.adaptivePredict(this._input, 11, this._ctx);
        switch (e) {
          case 1:
            ((t = new Be(this, t)),
              this.enterOuterAlt(t, 1),
              (this.state = 145),
              this.primaryExpression());
            break;
          case 2:
            ((t = new Ke(this, t)),
              this.enterOuterAlt(t, 2),
              (this.state = 146),
              this.match(x.PLUS),
              (this.state = 147),
              this.unaryExpression());
            break;
          case 3:
            ((t = new Ve(this, t)),
              this.enterOuterAlt(t, 3),
              (this.state = 148),
              this.match(x.MINUS),
              (this.state = 149),
              this.unaryExpression());
            break;
          case 4:
            ((t = new Ge(this, t)),
              this.enterOuterAlt(t, 4),
              (this.state = 150),
              this.match(x.NOT),
              (this.state = 151),
              this.unaryExpression());
            break;
          case 5:
            ((t = new ze(this, t)),
              this.enterOuterAlt(t, 5),
              (this.state = 152),
              this.match(x.BANG),
              (this.state = 153),
              this.unaryExpression());
            break;
        }
      } catch (n) {
        if (n instanceof E.error.RecognitionException)
          ((t.exception = n),
            this._errHandler.reportError(this, n),
            this._errHandler.recover(this, n));
        else throw n;
      } finally {
        this.exitRule();
      }
      return t;
    }
    primaryExpression() {
      let t = new oe(this, this._ctx, this.state);
      this.enterRule(t, 28, x.RULE_primaryExpression);
      try {
        ((this.state = 166), this._errHandler.sync(this));
        var e = this._interp.adaptivePredict(this._input, 12, this._ctx);
        switch (e) {
          case 1:
            (this.enterOuterAlt(t, 1), (this.state = 156), this.fieldReference());
            break;
          case 2:
            (this.enterOuterAlt(t, 2), (this.state = 157), this.constant());
            break;
          case 3:
            (this.enterOuterAlt(t, 3), (this.state = 158), this.match(x.TRUE));
            break;
          case 4:
            (this.enterOuterAlt(t, 4), (this.state = 159), this.match(x.FALSE));
            break;
          case 5:
            (this.enterOuterAlt(t, 5), (this.state = 160), this.match(x.NULL));
            break;
          case 6:
            (this.enterOuterAlt(t, 6),
              (this.state = 161),
              this.match(x.LPAREN),
              (this.state = 162),
              this.logicalOrExpression(),
              (this.state = 163),
              this.match(x.RPAREN));
            break;
          case 7:
            (this.enterOuterAlt(t, 7), (this.state = 165), this.functionCall());
            break;
        }
      } catch (n) {
        if (n instanceof E.error.RecognitionException)
          ((t.exception = n),
            this._errHandler.reportError(this, n),
            this._errHandler.recover(this, n));
        else throw n;
      } finally {
        this.exitRule();
      }
      return t;
    }
    functionCall() {
      let t = new le(this, this._ctx, this.state);
      this.enterRule(t, 30, x.RULE_functionCall);
      var e = 0;
      try {
        (this.enterOuterAlt(t, 1),
          (this.state = 168),
          this.match(x.IDENT),
          (this.state = 169),
          this.match(x.LPAREN),
          (this.state = 178),
          this._errHandler.sync(this));
        var n = this._interp.adaptivePredict(this._input, 14, this._ctx);
        if (n === 1)
          for (
            this.state = 170,
              this.expression(),
              this.state = 175,
              this._errHandler.sync(this),
              e = this._input.LA(1);
            e === 6;
          )
            ((this.state = 171),
              this.match(x.COMMA),
              (this.state = 172),
              this.expression(),
              (this.state = 177),
              this._errHandler.sync(this),
              (e = this._input.LA(1)));
        ((this.state = 180), this.match(x.RPAREN));
      } catch (s) {
        if (s instanceof E.error.RecognitionException)
          ((t.exception = s),
            this._errHandler.reportError(this, s),
            this._errHandler.recover(this, s));
        else throw s;
      } finally {
        this.exitRule();
      }
      return t;
    }
    fieldReferenceRoot() {
      let t = new qe(this, this._ctx, this.state);
      this.enterRule(t, 32, x.RULE_fieldReferenceRoot);
      try {
        (this.enterOuterAlt(t, 1),
          (this.state = 182),
          this.fieldReference(),
          (this.state = 183),
          this.match(x.EOF));
      } catch (e) {
        if (e instanceof E.error.RecognitionException)
          ((t.exception = e),
            this._errHandler.reportError(this, e),
            this._errHandler.recover(this, e));
        else throw e;
      } finally {
        this.exitRule();
      }
      return t;
    }
    fieldReference() {
      let t = new bt(this, this._ctx, this.state);
      this.enterRule(t, 34, x.RULE_fieldReference);
      try {
        ((this.state = 188), this._errHandler.sync(this));
        var e = this._interp.adaptivePredict(this._input, 15, this._ctx);
        switch (e) {
          case 1:
            (this.enterOuterAlt(t, 1), (this.state = 185), this.fieldReferenceLiteral());
            break;
          case 2:
            if ((this.enterOuterAlt(t, 2), (this.state = 186), !this.allowSubscripts))
              throw new E.error.FailedPredicateException(this, 'this.allowSubscripts');
            ((this.state = 187), this.subscriptedExpression());
            break;
        }
      } catch (n) {
        if (n instanceof E.error.RecognitionException)
          ((t.exception = n),
            this._errHandler.reportError(this, n),
            this._errHandler.recover(this, n));
        else throw n;
      } finally {
        this.exitRule();
      }
      return t;
    }
    subscriptedExpression() {
      let t = new ae(this, this._ctx, this.state);
      this.enterRule(t, 36, x.RULE_subscriptedExpression);
      var e = 0;
      try {
        (this.enterOuterAlt(t, 1),
          (this.state = 190),
          this.fieldReferenceLiteral(),
          (this.state = 192),
          this._errHandler.sync(this),
          (e = this._input.LA(1)));
        do
          ((this.state = 191),
            this.fieldSelector(),
            (this.state = 194),
            this._errHandler.sync(this),
            (e = this._input.LA(1)));
        while (e === 3 || e === 18);
      } catch (n) {
        if (n instanceof E.error.RecognitionException)
          ((t.exception = n),
            this._errHandler.reportError(this, n),
            this._errHandler.recover(this, n));
        else throw n;
      } finally {
        this.exitRule();
      }
      return t;
    }
    fieldSelector() {
      let t = new at(this, this._ctx, this.state);
      this.enterRule(t, 38, x.RULE_fieldSelector);
      try {
        switch (((this.state = 202), this._errHandler.sync(this), this._input.LA(1))) {
          case 3:
            ((t = new Ye(this, t)),
              this.enterOuterAlt(t, 1),
              (this.state = 196),
              this.match(x.LSQUAREBRACKET),
              (this.state = 197),
              this.expression(),
              (this.state = 198),
              this.match(x.RSQUAREBRACKET));
            break;
          case 18:
            ((t = new Qe(this, t)),
              this.enterOuterAlt(t, 2),
              (this.state = 200),
              this.match(x.DOT),
              (this.state = 201),
              this.match(x.IDENT));
            break;
          default:
            throw new E.error.NoViableAltException(this);
        }
      } catch (e) {
        if (e instanceof E.error.RecognitionException)
          ((t.exception = e),
            this._errHandler.reportError(this, e),
            this._errHandler.recover(this, e));
        else throw e;
      } finally {
        this.exitRule();
      }
      return t;
    }
  };
(A(x, 'grammarFileName', 'Formula.g4'),
  A(x, 'literalNames', [
    null,
    "'('",
    "')'",
    "'['",
    "']'",
    "':'",
    "','",
    "'!'",
    "'~'",
    "'/'",
    "'+'",
    "'-'",
    "'*'",
    "'>='",
    "'>'",
    "'<='",
    "'<'",
    "';'",
    "'.'",
    "'&'",
    "'^'",
    "'=>'",
    "'||'",
    "'&&'",
    "'='",
    "'=='",
    "'<>'",
    "'!='",
  ]),
  A(x, 'symbolicNames', [
    null,
    'LPAREN',
    'RPAREN',
    'LSQUAREBRACKET',
    'RSQUAREBRACKET',
    'COLON',
    'COMMA',
    'BANG',
    'BNOT',
    'DIV',
    'PLUS',
    'MINUS',
    'STAR',
    'GE',
    'GT',
    'LE',
    'LT',
    'SEMI',
    'DOT',
    'CONCAT',
    'EXPONENT',
    'MAPTO',
    'INFIX_OR',
    'INFIX_AND',
    'EQUAL',
    'EQUAL2',
    'NOT_EQUAL',
    'NOT_EQUAL2',
    'NOT',
    'TRUE',
    'FALSE',
    'NULL',
    'WS',
    'STRING_LITERAL',
    'COMMENT',
    'IDENT',
    'NUMBER',
    'ROOT',
    'TEMPLATE',
    'UNARY_MINUS',
    'UNARY_PLUS',
    'FUNCTION_CALL',
    'NOUNESCAPE_STRING_LITERAL',
    'TEMPLATE_STRING_LITERAL',
    'DYNAMIC_REF',
    'DYNAMIC_REF_ROOT',
    'DYNAMIC_REF_IDENT',
    'OR',
    'AND',
  ]),
  A(x, 'ruleNames', [
    'formula',
    'fieldReferenceLiteral',
    'constant',
    'map',
    'map_content',
    'expression',
    'logicalOrExpression',
    'logicalAndExpression',
    'equalityExpression',
    'relationalExpression',
    'additiveExpression',
    'multiplicativeExpression',
    'exponentExpression',
    'unaryExpression',
    'primaryExpression',
    'functionCall',
    'fieldReferenceRoot',
    'fieldReference',
    'subscriptedExpression',
    'fieldSelector',
  ]));
var a = x;
a.EOF = E.Token.EOF;
a.LPAREN = 1;
a.RPAREN = 2;
a.LSQUAREBRACKET = 3;
a.RSQUAREBRACKET = 4;
a.COLON = 5;
a.COMMA = 6;
a.BANG = 7;
a.BNOT = 8;
a.DIV = 9;
a.PLUS = 10;
a.MINUS = 11;
a.STAR = 12;
a.GE = 13;
a.GT = 14;
a.LE = 15;
a.LT = 16;
a.SEMI = 17;
a.DOT = 18;
a.CONCAT = 19;
a.EXPONENT = 20;
a.MAPTO = 21;
a.INFIX_OR = 22;
a.INFIX_AND = 23;
a.EQUAL = 24;
a.EQUAL2 = 25;
a.NOT_EQUAL = 26;
a.NOT_EQUAL2 = 27;
a.NOT = 28;
a.TRUE = 29;
a.FALSE = 30;
a.NULL = 31;
a.WS = 32;
a.STRING_LITERAL = 33;
a.COMMENT = 34;
a.IDENT = 35;
a.NUMBER = 36;
a.ROOT = 37;
a.TEMPLATE = 38;
a.UNARY_MINUS = 39;
a.UNARY_PLUS = 40;
a.FUNCTION_CALL = 41;
a.NOUNESCAPE_STRING_LITERAL = 42;
a.TEMPLATE_STRING_LITERAL = 43;
a.DYNAMIC_REF = 44;
a.DYNAMIC_REF_ROOT = 45;
a.DYNAMIC_REF_IDENT = 46;
a.OR = 47;
a.AND = 48;
a.RULE_formula = 0;
a.RULE_fieldReferenceLiteral = 1;
a.RULE_constant = 2;
a.RULE_map = 3;
a.RULE_map_content = 4;
a.RULE_expression = 5;
a.RULE_logicalOrExpression = 6;
a.RULE_logicalAndExpression = 7;
a.RULE_equalityExpression = 8;
a.RULE_relationalExpression = 9;
a.RULE_additiveExpression = 10;
a.RULE_multiplicativeExpression = 11;
a.RULE_exponentExpression = 12;
a.RULE_unaryExpression = 13;
a.RULE_primaryExpression = 14;
a.RULE_functionCall = 15;
a.RULE_fieldReferenceRoot = 16;
a.RULE_fieldReference = 17;
a.RULE_subscriptedExpression = 18;
a.RULE_fieldSelector = 19;
var Ue = class extends E.ParserRuleContext {
    constructor(t, e, n) {
      (e === void 0 && (e = null),
        n == null && (n = -1),
        super(e, n),
        (this.parser = t),
        (this.ruleIndex = a.RULE_formula));
    }
    expression() {
      return this.getTypedRuleContext(z, 0);
    }
    EOF() {
      return this.getToken(a.EOF, 0);
    }
  },
  Lt = class extends E.ParserRuleContext {
    constructor(t, e, n) {
      (e === void 0 && (e = null),
        n == null && (n = -1),
        super(e, n),
        (this.parser = t),
        (this.ruleIndex = a.RULE_fieldReferenceLiteral));
    }
    IDENT() {
      return this.getToken(a.IDENT, 0);
    }
  },
  re = class extends E.ParserRuleContext {
    constructor(t, e, n) {
      (e === void 0 && (e = null),
        n == null && (n = -1),
        super(e, n),
        (this.parser = t),
        (this.ruleIndex = a.RULE_constant),
        (this._STRING_LITERAL = null));
    }
    NUMBER() {
      return this.getToken(a.NUMBER, 0);
    }
    STRING_LITERAL() {
      return this.getToken(a.STRING_LITERAL, 0);
    }
    map() {
      return this.getTypedRuleContext(ie, 0);
    }
  },
  ie = class extends E.ParserRuleContext {
    constructor(t, e, n) {
      (e === void 0 && (e = null),
        n == null && (n = -1),
        super(e, n),
        (this.parser = t),
        (this.ruleIndex = a.RULE_map));
    }
    map_content() {
      return this.getTypedRuleContext(xt, 0);
    }
  },
  xt = class extends E.ParserRuleContext {
    constructor(t, e, n) {
      (e === void 0 && (e = null),
        n == null && (n = -1),
        super(e, n),
        (this.parser = t),
        (this.ruleIndex = a.RULE_map_content));
    }
    copyFrom(t) {
      super.copyFrom(t);
    }
  },
  Me = class extends xt {
    constructor(e, n) {
      super(e);
      A(this, 'IDENT', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.IDENT) : this.getToken(a.IDENT, e)
        );
      });
      A(this, 'EQUAL', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.EQUAL) : this.getToken(a.EQUAL, e)
        );
      });
      A(this, 'expression', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTypedRuleContexts(z) : this.getTypedRuleContext(z, e)
        );
      });
      A(this, 'COMMA', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.COMMA) : this.getToken(a.COMMA, e)
        );
      });
      super.copyFrom(n);
    }
    LSQUAREBRACKET() {
      return this.getToken(a.LSQUAREBRACKET, 0);
    }
    RSQUAREBRACKET() {
      return this.getToken(a.RSQUAREBRACKET, 0);
    }
  };
a.Map_content_identContext = Me;
var He = class extends xt {
  constructor(e, n) {
    super(e);
    A(this, 'EQUAL', function (e) {
      return (
        e === void 0 && (e = null),
        e === null ? this.getTokens(a.EQUAL) : this.getToken(a.EQUAL, e)
      );
    });
    A(this, 'expression', function (e) {
      return (
        e === void 0 && (e = null),
        e === null ? this.getTypedRuleContexts(z) : this.getTypedRuleContext(z, e)
      );
    });
    A(this, 'STRING_LITERAL', function (e) {
      return (
        e === void 0 && (e = null),
        e === null ? this.getTokens(a.STRING_LITERAL) : this.getToken(a.STRING_LITERAL, e)
      );
    });
    A(this, 'COMMA', function (e) {
      return (
        e === void 0 && (e = null),
        e === null ? this.getTokens(a.COMMA) : this.getToken(a.COMMA, e)
      );
    });
    ((this.s1 = null), (this.s2 = null), super.copyFrom(n));
  }
  LSQUAREBRACKET() {
    return this.getToken(a.LSQUAREBRACKET, 0);
  }
  RSQUAREBRACKET() {
    return this.getToken(a.RSQUAREBRACKET, 0);
  }
};
a.Map_content_string_literalContext = He;
var z = class extends E.ParserRuleContext {
    constructor(t, e, n) {
      (e === void 0 && (e = null),
        n == null && (n = -1),
        super(e, n),
        (this.parser = t),
        (this.ruleIndex = a.RULE_expression));
    }
    logicalOrExpression() {
      return this.getTypedRuleContext(It, 0);
    }
  },
  It = class extends E.ParserRuleContext {
    constructor(e, n, s) {
      (n === void 0 && (n = null), s == null && (s = -1));
      super(n, s);
      A(this, 'logicalAndExpression', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTypedRuleContexts(yt) : this.getTypedRuleContext(yt, e)
        );
      });
      A(this, 'INFIX_OR', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.INFIX_OR) : this.getToken(a.INFIX_OR, e)
        );
      });
      ((this.parser = e), (this.ruleIndex = a.RULE_logicalOrExpression));
    }
  },
  yt = class extends E.ParserRuleContext {
    constructor(e, n, s) {
      (n === void 0 && (n = null), s == null && (s = -1));
      super(n, s);
      A(this, 'equalityExpression', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTypedRuleContexts(Ot) : this.getTypedRuleContext(Ot, e)
        );
      });
      A(this, 'INFIX_AND', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.INFIX_AND) : this.getToken(a.INFIX_AND, e)
        );
      });
      ((this.parser = e), (this.ruleIndex = a.RULE_logicalAndExpression));
    }
  },
  Ot = class extends E.ParserRuleContext {
    constructor(e, n, s) {
      (n === void 0 && (n = null), s == null && (s = -1));
      super(n, s);
      A(this, 'relationalExpression', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTypedRuleContexts(kt) : this.getTypedRuleContext(kt, e)
        );
      });
      A(this, 'NOT_EQUAL', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.NOT_EQUAL) : this.getToken(a.NOT_EQUAL, e)
        );
      });
      A(this, 'EQUAL', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.EQUAL) : this.getToken(a.EQUAL, e)
        );
      });
      A(this, 'NOT_EQUAL2', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.NOT_EQUAL2) : this.getToken(a.NOT_EQUAL2, e)
        );
      });
      A(this, 'EQUAL2', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.EQUAL2) : this.getToken(a.EQUAL2, e)
        );
      });
      ((this.parser = e), (this.ruleIndex = a.RULE_equalityExpression));
    }
  },
  kt = class extends E.ParserRuleContext {
    constructor(e, n, s) {
      (n === void 0 && (n = null), s == null && (s = -1));
      super(n, s);
      A(this, 'additiveExpression', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTypedRuleContexts(wt) : this.getTypedRuleContext(wt, e)
        );
      });
      A(this, 'LT', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.LT) : this.getToken(a.LT, e)
        );
      });
      A(this, 'GT', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.GT) : this.getToken(a.GT, e)
        );
      });
      A(this, 'LE', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.LE) : this.getToken(a.LE, e)
        );
      });
      A(this, 'GE', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.GE) : this.getToken(a.GE, e)
        );
      });
      ((this.parser = e), (this.ruleIndex = a.RULE_relationalExpression));
    }
  },
  wt = class extends E.ParserRuleContext {
    constructor(e, n, s) {
      (n === void 0 && (n = null), s == null && (s = -1));
      super(n, s);
      A(this, 'multiplicativeExpression', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTypedRuleContexts(Pt) : this.getTypedRuleContext(Pt, e)
        );
      });
      A(this, 'PLUS', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.PLUS) : this.getToken(a.PLUS, e)
        );
      });
      A(this, 'MINUS', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.MINUS) : this.getToken(a.MINUS, e)
        );
      });
      A(this, 'CONCAT', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.CONCAT) : this.getToken(a.CONCAT, e)
        );
      });
      ((this.parser = e), (this.ruleIndex = a.RULE_additiveExpression));
    }
  },
  Pt = class extends E.ParserRuleContext {
    constructor(e, n, s) {
      (n === void 0 && (n = null), s == null && (s = -1));
      super(n, s);
      A(this, 'exponentExpression', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTypedRuleContexts(Dt) : this.getTypedRuleContext(Dt, e)
        );
      });
      A(this, 'EXPONENT', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.EXPONENT) : this.getToken(a.EXPONENT, e)
        );
      });
      ((this.parser = e), (this.ruleIndex = a.RULE_multiplicativeExpression));
    }
  },
  Dt = class extends E.ParserRuleContext {
    constructor(e, n, s) {
      (n === void 0 && (n = null), s == null && (s = -1));
      super(n, s);
      A(this, 'unaryExpression', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTypedRuleContexts(b) : this.getTypedRuleContext(b, e)
        );
      });
      A(this, 'STAR', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.STAR) : this.getToken(a.STAR, e)
        );
      });
      A(this, 'DIV', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.DIV) : this.getToken(a.DIV, e)
        );
      });
      ((this.parser = e), (this.ruleIndex = a.RULE_exponentExpression));
    }
  },
  b = class extends E.ParserRuleContext {
    constructor(t, e, n) {
      (e === void 0 && (e = null),
        n == null && (n = -1),
        super(e, n),
        (this.parser = t),
        (this.ruleIndex = a.RULE_unaryExpression));
    }
    copyFrom(t) {
      super.copyFrom(t);
    }
  },
  Be = class extends b {
    constructor(t, e) {
      (super(t), super.copyFrom(e));
    }
    primaryExpression() {
      return this.getTypedRuleContext(oe, 0);
    }
  };
a.UnaryExpression_primaryContext = Be;
var Ge = class extends b {
  constructor(t, e) {
    (super(t), super.copyFrom(e));
  }
  NOT() {
    return this.getToken(a.NOT, 0);
  }
  unaryExpression() {
    return this.getTypedRuleContext(b, 0);
  }
};
a.UnaryExpression_notContext = Ge;
var Ve = class extends b {
  constructor(t, e) {
    (super(t), super.copyFrom(e));
  }
  MINUS() {
    return this.getToken(a.MINUS, 0);
  }
  unaryExpression() {
    return this.getTypedRuleContext(b, 0);
  }
};
a.UnaryExpression_minusContext = Ve;
var ze = class extends b {
  constructor(t, e) {
    (super(t), super.copyFrom(e));
  }
  BANG() {
    return this.getToken(a.BANG, 0);
  }
  unaryExpression() {
    return this.getTypedRuleContext(b, 0);
  }
};
a.UnaryExpression_bangContext = ze;
var Ke = class extends b {
  constructor(t, e) {
    (super(t), super.copyFrom(e));
  }
  PLUS() {
    return this.getToken(a.PLUS, 0);
  }
  unaryExpression() {
    return this.getTypedRuleContext(b, 0);
  }
};
a.UnaryExpression_plusContext = Ke;
var oe = class extends E.ParserRuleContext {
    constructor(t, e, n) {
      (e === void 0 && (e = null),
        n == null && (n = -1),
        super(e, n),
        (this.parser = t),
        (this.ruleIndex = a.RULE_primaryExpression));
    }
    fieldReference() {
      return this.getTypedRuleContext(bt, 0);
    }
    constant() {
      return this.getTypedRuleContext(re, 0);
    }
    TRUE() {
      return this.getToken(a.TRUE, 0);
    }
    FALSE() {
      return this.getToken(a.FALSE, 0);
    }
    NULL() {
      return this.getToken(a.NULL, 0);
    }
    LPAREN() {
      return this.getToken(a.LPAREN, 0);
    }
    logicalOrExpression() {
      return this.getTypedRuleContext(It, 0);
    }
    RPAREN() {
      return this.getToken(a.RPAREN, 0);
    }
    functionCall() {
      return this.getTypedRuleContext(le, 0);
    }
  },
  le = class extends E.ParserRuleContext {
    constructor(e, n, s) {
      (n === void 0 && (n = null), s == null && (s = -1));
      super(n, s);
      A(this, 'expression', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTypedRuleContexts(z) : this.getTypedRuleContext(z, e)
        );
      });
      A(this, 'COMMA', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTokens(a.COMMA) : this.getToken(a.COMMA, e)
        );
      });
      ((this.parser = e), (this.ruleIndex = a.RULE_functionCall));
    }
    IDENT() {
      return this.getToken(a.IDENT, 0);
    }
    LPAREN() {
      return this.getToken(a.LPAREN, 0);
    }
    RPAREN() {
      return this.getToken(a.RPAREN, 0);
    }
  },
  qe = class extends E.ParserRuleContext {
    constructor(t, e, n) {
      (e === void 0 && (e = null),
        n == null && (n = -1),
        super(e, n),
        (this.parser = t),
        (this.ruleIndex = a.RULE_fieldReferenceRoot));
    }
    fieldReference() {
      return this.getTypedRuleContext(bt, 0);
    }
    EOF() {
      return this.getToken(a.EOF, 0);
    }
  },
  bt = class extends E.ParserRuleContext {
    constructor(t, e, n) {
      (e === void 0 && (e = null),
        n == null && (n = -1),
        super(e, n),
        (this.parser = t),
        (this.ruleIndex = a.RULE_fieldReference));
    }
    fieldReferenceLiteral() {
      return this.getTypedRuleContext(Lt, 0);
    }
    subscriptedExpression() {
      return this.getTypedRuleContext(ae, 0);
    }
  },
  ae = class extends E.ParserRuleContext {
    constructor(e, n, s) {
      (n === void 0 && (n = null), s == null && (s = -1));
      super(n, s);
      A(this, 'fieldSelector', function (e) {
        return (
          e === void 0 && (e = null),
          e === null ? this.getTypedRuleContexts(at) : this.getTypedRuleContext(at, e)
        );
      });
      ((this.parser = e), (this.ruleIndex = a.RULE_subscriptedExpression));
    }
    fieldReferenceLiteral() {
      return this.getTypedRuleContext(Lt, 0);
    }
  },
  at = class extends E.ParserRuleContext {
    constructor(t, e, n) {
      (e === void 0 && (e = null),
        n == null && (n = -1),
        super(e, n),
        (this.parser = t),
        (this.ruleIndex = a.RULE_fieldSelector));
    }
    copyFrom(t) {
      super.copyFrom(t);
    }
  },
  Ye = class extends at {
    constructor(t, e) {
      (super(t), super.copyFrom(e));
    }
    LSQUAREBRACKET() {
      return this.getToken(a.LSQUAREBRACKET, 0);
    }
    expression() {
      return this.getTypedRuleContext(z, 0);
    }
    RSQUAREBRACKET() {
      return this.getToken(a.RSQUAREBRACKET, 0);
    }
  };
a.FieldSelector_expressionContext = Ye;
var Qe = class extends at {
  constructor(t, e) {
    (super(t), super.copyFrom(e));
  }
  DOT() {
    return this.getToken(a.DOT, 0);
  }
  IDENT() {
    return this.getToken(a.IDENT, 0);
  }
};
a.FieldSelector_identContext = Qe;
a.FormulaContext = Ue;
a.FieldReferenceLiteralContext = Lt;
a.ConstantContext = re;
a.MapContext = ie;
a.Map_contentContext = xt;
a.ExpressionContext = z;
a.LogicalOrExpressionContext = It;
a.LogicalAndExpressionContext = yt;
a.EqualityExpressionContext = Ot;
a.RelationalExpressionContext = kt;
a.AdditiveExpressionContext = wt;
a.MultiplicativeExpressionContext = Pt;
a.ExponentExpressionContext = Dt;
a.UnaryExpressionContext = b;
a.PrimaryExpressionContext = oe;
a.FunctionCallContext = le;
a.FieldReferenceRootContext = qe;
a.FieldReferenceContext = bt;
a.SubscriptedExpressionContext = ae;
a.FieldSelectorContext = at;
var bn = new (class extends E.error.ErrorListener {
  syntaxError(i, t, e, n, s) {
    throw new SyntaxError(`Line ${e}, column ${n + 1}: ${s}`);
  }
})();
function Ws(i, t, e) {
  let n = new m(new E.InputStream(i, !1));
  (n.removeErrorListeners(), n.addErrorListener(bn));
  let s = new a(new E.CommonTokenStream(n));
  return (
    s.removeErrorListeners(),
    s.addErrorListener(bn),
    (s.allowSubscripts = t),
    e ? s.fieldReferenceRoot() : s.formula()
  );
}
var js = a.ruleNames,
  $s = a.symbolicNames;
export { Ws as parse, js as syntaxRules, $s as syntaxTokens };
