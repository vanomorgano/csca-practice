(() => {
  'use strict';

  function compile(expression) {
    const source = expression.toLowerCase().replace(/\s+/gu, '').replace(/−/gu, '-')
      .replace(/[·×]/gu, '*').replace(/÷/gu, '/').replace(/²/gu, '^2').replace(/³/gu, '^3');
    if (!source || source.length > 200) throw new Error('Введи выражение длиной до 200 символов.');
    const tokens = source.replace(/([\d.])x(?![a-z])/gu, '$1*x').match(/(?:\d+(?:\.\d*)?|\.\d+)|[a-z]+|[+*/^()-]|./gu) || [];
    const functions = { sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt,
      abs: Math.abs, ln: Math.log, log: Math.log10, exp: Math.exp };
    let index = 0;
    const invalid = () => { throw new Error('Проверь выражение и скобки. Число перед x можно писать без знака умножения.'); };
    function atom() {
      const token = tokens[index++];
      if (token === '(') {
        const value = sum();
        if (tokens[index++] !== ')') invalid();
        return value;
      }
      if (token === 'x') return x => x;
      if (token === 'pi') return () => Math.PI;
      if (token === 'e') return () => Math.E;
      if (/^(?:\d|\.)/u.test(token || '') && Number.isFinite(Number(token))) return () => Number(token);
      if (Object.prototype.hasOwnProperty.call(functions, token) && tokens[index] === '(') {
        const argument = atom();
        return x => functions[token](argument(x));
      }
      return invalid();
    }
    function unary() {
      const token = tokens[index];
      if (token === '-' || token === '+') {
        index++;
        const value = unary();
        return x => token === '-' ? -value(x) : value(x);
      }
      const base = atom();
      if (tokens[index] !== '^') return base;
      index++;
      const exponent = unary();
      return x => base(x) ** exponent(x);
    }
    function product() {
      let left = unary();
      while (tokens[index] === '*' || tokens[index] === '/') {
        const op = tokens[index++];
        const a = left, b = unary();
        left = x => op === '*' ? a(x) * b(x) : a(x) / b(x);
      }
      return left;
    }
    function sum() {
      let left = product();
      while (tokens[index] === '+' || tokens[index] === '-') {
        const op = tokens[index++];
        const a = left, b = product();
        left = x => op === '+' ? a(x) + b(x) : a(x) - b(x);
      }
      return left;
    }
    const result = sum();
    if (index !== tokens.length) invalid();
    return result;
  }

  function adaptiveIndex(deck, index, level) {
    const levels = ['easy', 'medium', 'hard'];
    const target = levels.indexOf(level);
    let best = index, distance = Infinity;
    for (let i = index; i < deck.length; i++) {
      const current = Math.abs(levels.indexOf(deck[i].difficulty) - target);
      if (current < distance) { best = i; distance = current; }
      if (!current) break;
    }
    return best;
  }

  function forecast(scores) {
    if (scores.length < 3) return null;
    const weights = scores.map((_, index) => scores.length - index);
    const mean = scores.reduce((sum, score, index) => sum + score * weights[index], 0) /
      weights.reduce((sum, weight) => sum + weight, 0);
    return { mean, min: Math.min(...scores), max: Math.max(...scores) };
  }

  window.CSCALearning = { compile, adaptiveIndex, forecast };
})();
