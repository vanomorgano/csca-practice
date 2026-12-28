(() => {
  'use strict';

  const modules = [
    {
      id: 'sets', title: 'Множества и неравенства', displayTitle: 'Sets & Inequalities', translation: 'Множества и неравенства', icon: '∩',
      groups: [
        { id: 'sets', title: 'Sets', translation: 'Множества' },
        { id: 'inequalities', title: 'Inequalities', translation: 'Неравенства' }
      ]
    },
    {
      id: 'functions', title: 'Функции', displayTitle: 'Functions', translation: 'Функции', icon: 'ƒ',
      groups: [
        { id: 'elementary-functions', title: 'Elementary Functions', translation: 'Элементарные функции' },
        { id: 'calculus', title: 'Calculus', translation: 'Математический анализ' },
        { id: 'trig', title: 'Trigonometry', translation: 'Тригонометрия' },
        { id: 'sequences', title: 'Sequences', translation: 'Последовательности' }
      ]
    },
    {
      id: 'geometry', title: 'Геометрия и алгебра', displayTitle: 'Geometry & Algebra', translation: 'Геометрия и алгебра', icon: '◇',
      groups: [
        { id: 'space-coordinates', title: 'Space Coordinates', translation: 'Координаты в пространстве' },
        { id: 'complex-numbers', title: 'Complex Numbers', translation: 'Комплексные числа' },
        { id: 'vectors', title: 'Vectors', translation: 'Векторы' },
        { id: 'solid-geometry', title: 'Solid Geometry', translation: 'Стереометрия' },
        { id: 'analytic-geometry', title: 'Analytic Geometry', translation: 'Аналитическая геометрия' },
        { id: 'algebra', title: 'Algebra', translation: 'Алгебра' }
      ]
    },
    {
      id: 'probability', title: 'Вероятность и статистика', displayTitle: 'Probability & Statistics', translation: 'Вероятность и статистика', icon: 'σ',
      groups: [{ id: 'probability', title: 'Probability & Statistics', translation: 'Вероятность и статистика' }]
    }
  ];

  const num = value => String(value).replace('-', '−');
  const pair = (x, y) => '(' + num(x) + '; ' + num(y) + ')';
  const point3 = (x, y, z) => '(' + [x, y, z].map(num).join('; ') + ')';
  const bounds = (left, right, closedLeft = false, closedRight = false) =>
    (closedLeft ? '[' : '(') + num(left) + '; ' + num(right) + (closedRight ? ']' : ')');
  const shift = (variable, amount) => amount < 0
    ? variable + ' − ' + -amount
    : variable + ' + ' + amount;
  const gcd = (a, b) => b === 0 ? Math.abs(a) : gcd(b, a % b);
  const fraction = (numerator, denominator) => {
    const divisor = gcd(numerator, denominator);
    const top = numerator / divisor;
    const bottom = denominator / divisor;
    return bottom === 1 ? num(top) : num(top) + '/' + bottom;
  };
  const piRatio = (numerator, denominator) => {
    const divisor = gcd(numerator, denominator);
    const top = numerator / divisor;
    const bottom = denominator / divisor;
    const coefficient = top === 1 ? '' : num(top);
    return coefficient + 'π' + (bottom === 1 ? '' : '/' + bottom);
  };
  const root = value => {
    let factor = Math.floor(Math.sqrt(value));
    while (value % (factor * factor) !== 0) factor--;
    const rest = value / (factor * factor);
    if (rest === 1) return num(factor);
    return (factor === 1 ? '' : factor) + '√' + rest;
  };
  const complex = (real, imaginary) => {
    if (imaginary === 0) return num(real);
    const term = Math.abs(imaginary) === 1 ? 'i' : Math.abs(imaginary) + 'i';
    if (real === 0) return (imaginary < 0 ? '−' : '') + term;
    return num(real) + (imaginary < 0 ? ' − ' : ' + ') + term;
  };

  function question(prompt, answer, distractors, solution) {
    return { prompt, answer: num(answer), options: [answer, ...distractors].map(num), solution };
  }

  function translatedPrompt(prompt, pattern, render, lessonTitle) {
    const match = prompt.match(pattern);
    if (!match) throw new Error('Не удалось перевести условие: ' + lessonTitle + ' — ' + prompt);
    return render(...match.slice(1));
  }

  const promptInEnglish = {
    'Объединение множеств': p => translatedPrompt(p, /^В группе (.+?) учеников\. Задачу A решили (.+?), задачу B — (.+?), обе — (.+?)\. Сколько учеников не решили ни одной задачи\?$/, (total, a, b, both) => `In a group of ${total} students, ${a} solved problem A, ${b} solved problem B, and ${both} solved both. How many solved neither?`, 'Объединение множеств'),
    'Пересечение интервалов': p => translatedPrompt(p, /^Даны A = (.+?) и B = (.+?)\. Найди A ∩ B\.$/, (a, b) => `Given A = ${a} and B = ${b}, find A ∩ B.`, 'Пересечение интервалов'),
    'Разность множеств': p => translatedPrompt(p, /^Даны A = (.+?) и B = (.+?)\. Как выглядит A ∖ B\?$/, (a, b) => `Given A = ${a} and B = ${b}, what is A ∖ B?`, 'Разность множеств'),
    'Линейное неравенство': p => translatedPrompt(p, /^Какое наибольшее целое число удовлетворяет неравенству (.+?)\?$/, inequality => `What is the greatest integer that satisfies the inequality ${inequality}?`, 'Линейное неравенство'),
    'Квадратное неравенство': p => translatedPrompt(p, /^Реши неравенство (.+?)\.$/, inequality => `Solve the inequality ${inequality}.`, 'Квадратное неравенство'),
    'Рациональное неравенство': p => translatedPrompt(p, /^Реши неравенство (.+?)\.$/, inequality => `Solve the inequality ${inequality}.`, 'Рациональное неравенство'),
    'Целые решения квадратного неравенства': p => translatedPrompt(p, /^Сколько целых решений у неравенства (.+?)\?$/, inequality => `How many integer solutions does the inequality ${inequality} have?`, 'Целые решения квадратного неравенства'),
    'Неравенство с модулем': p => translatedPrompt(p, /^Найди множество решений (.+?)\.$/, inequality => `Find the solution set of ${inequality}.`, 'Неравенство с модулем'),
    'Логарифмическое неравенство': p => translatedPrompt(p, /^Реши неравенство (.+?)\.$/, inequality => `Solve the inequality ${inequality}.`, 'Логарифмическое неравенство'),
    'Подсчёт кратных чисел': p => translatedPrompt(p, /^Сколько целых чисел от (.+?) до (.+?) включительно не делятся ни на (.+?), ни на (.+?)\?$/, (first, last, a, b) => `How many integers from ${first} to ${last}, inclusive, are divisible by neither ${a} nor ${b}?`, 'Подсчёт кратных чисел'),
    'Обратная функция': p => translatedPrompt(p, /^Какова обратная функция для (.+?)\?$/, expression => `What is the inverse function of ${expression}?`, 'Обратная функция'),
    'Область определения': p => translatedPrompt(p, /^Найди область определения (.+?)\.$/, expression => `Find the domain of ${expression}.`, 'Область определения'),
    'Минимум квадратичной функции': p => translatedPrompt(p, /^Чему равно наименьшее значение (.+?) на ℝ\?$/, expression => `What is the minimum value of ${expression} for x ∈ ℝ?`, 'Минимум квадратичной функции'),
    'Значения функции при противоположных аргументах': p => translatedPrompt(p, /^Если (.+?), чему равно (.+?)\?$/, (functionDefinition, expression) => `If ${functionDefinition}, what is ${expression}?`, 'Значения функции при противоположных аргументах'),
    'Область значений показательной функции': p => translatedPrompt(p, /^Найди область значений функции (.+?) на ℝ\.$/, expression => `Find the range of ${expression} for x ∈ ℝ.`, 'Область значений показательной функции'),
    'Подстановка в составной аргумент': p => translatedPrompt(p, /^Для всех x выполняется (.+?)\. Чему равно (.+?)\?$/, (equation, expression) => `For every x, ${equation}. Find ${expression}.`, 'Подстановка в составной аргумент'),
    'Производная и наклон касательной': p => translatedPrompt(p, /^Найди угловой коэффициент касательной к (.+?) в точке x = (.+?)\.$/, (functionDefinition, x) => `Find the slope of the tangent to ${functionDefinition.replace(/\b1x\b/g, 'x')} at x = ${x}.`, 'Производная и наклон касательной'),
    'Уравнение касательной': p => translatedPrompt(p, /^Проведена касательная к (.+?) в точке с абсциссой (.+?)\. Чему равна ордината на этой касательной при x = (.+?)\?$/, (functionDefinition, x, at) => `A tangent is drawn to ${functionDefinition} at x = ${x}. What is the y-coordinate on this tangent when x = ${at}?`, 'Уравнение касательной'),
    'Знак производной': p => translatedPrompt(p, /^На каком промежутке производная функции (.+?) отрицательна\?$/, functionDefinition => `On which interval is the derivative of ${functionDefinition} negative?`, 'Знак производной'),
    'Экстремум на отрезке': p => translatedPrompt(p, /^Найди наименьшее значение (.+?) на отрезке (.+?)\.$$/, (functionDefinition, interval) => `Find the minimum value of ${functionDefinition} on the interval ${interval}.`, 'Экстремум на отрезке'),
    'Косинус двойного угла': p => translatedPrompt(p, /^Известно, что (.+?)\. Вычисли (.+?)\.$/, (given, expression) => `Given that ${given}, calculate ${expression}.`, 'Косинус двойного угла'),
    'Равные косинусы': p => translatedPrompt(p, /^Каков наименьший угол α из (.+?), для которого (.+?)\?$/, (interval, equation) => `What is the smallest angle α in ${interval} such that ${equation}?`, 'Равные косинусы'),
    'Нули синуса': p => translatedPrompt(p, /^Сколько решений уравнения (.+?) на отрезке (.+?)\?$/, (equation, interval) => `How many solutions does the equation ${equation} have on the interval ${interval}?`, 'Нули синуса'),
    'Тангенс суммы': p => translatedPrompt(p, /^Если (.+?), чему равно (.+?)\?$/, (given, expression) => `If ${given}, what is ${expression}?`, 'Тангенс суммы'),
    'Число решений уравнения с косинусом': p => translatedPrompt(p, /^Сколько решений уравнения (.+?) на отрезке (.+?)\?$/, (equation, interval) => `How many solutions does the equation ${equation} have on the interval ${interval}?`, 'Число решений уравнения с косинусом'),
    'Период тригонометрической функции': p => translatedPrompt(p, /^Найди наименьший положительный период (.+?)\.$$/, expression => `Find the least positive period of ${expression}.`, 'Период тригонометрической функции'),
    'Область значений синусоиды': p => translatedPrompt(p, /^Какова область значений (.+?) при x ∈ ℝ\?$/, expression => `What is the range of ${expression} for x ∈ ℝ?`, 'Область значений синусоиды'),
    'Область определения тангенса': p => translatedPrompt(p, /^Найди область определения функции (.+?)\.$$/, expression => `Find the domain of ${expression}.`, 'Область определения тангенса'),
    'Знак синуса половинного угла': p => translatedPrompt(p, /^Пусть (.+?) и (.+?)\. Чему равен (.+?)\?$/, (range, condition, expression) => `Suppose ${range} and ${condition}. What is ${expression}?`, 'Знак синуса половинного угла'),
    'Связь суммы синуса и косинуса с двойным углом': p => translatedPrompt(p, /^Известно, что (.+?)\. Найди (.+?)\.$/, (given, expression) => `Given that ${given}, find ${expression}.`, 'Связь суммы синуса и косинуса с двойным углом'),
    'Член арифметической прогрессии': p => translatedPrompt(p, /^В арифметической прогрессии (.+?) и (.+?)\. Найди (.+?), член с номером (.+?)\.$$/, (first, difference, term, index) => `In an arithmetic sequence, ${first} and ${difference}. Find ${term}, the term with index ${index}.`, 'Член арифметической прогрессии'),
    'Сумма арифметической прогрессии': p => translatedPrompt(p, /^В арифметической прогрессии (.+?), (.+?)\. Найди сумму первых (.+?) членов\.$$/, (first, second, n) => `In an arithmetic sequence, ${first} and ${second}. Find the sum of the first ${n} terms.`, 'Сумма арифметической прогрессии'),
    'Знаменатель геометрической прогрессии': p => translatedPrompt(p, /^В геометрической прогрессии (.+?) и (.+?)\. Найди знаменатель q\.$$/, (first, second) => `In a geometric sequence, ${first} and ${second}. Find the common ratio q.`, 'Знаменатель геометрической прогрессии'),
    'Член последовательности по сумме': p => translatedPrompt(p, /^Дана сумма первых n членов (.+?)\. Найди член с номером (.+?)\.$$/, (sum, n) => `The sum of the first n terms is ${sum}. Find the term with index ${n}.`, 'Член последовательности по сумме'),
    'Сумма бесконечной геометрической прогрессии': p => translatedPrompt(p, /^Первый член бесконечной геометрической прогрессии равен (.+?), знаменатель (.+?)\. Найди её сумму\.$$/, (first, ratio) => `The first term of an infinite geometric series is ${first}, and its common ratio is ${ratio}. Find its sum.`, 'Сумма бесконечной геометрической прогрессии'),
    'Рекуррентная последовательность': p => translatedPrompt(p, /^Дано (.+?) и (.+?)\. Чему равно (.+?)\?$/, (first, recurrence, term) => `Given ${first} and ${recurrence}, find ${term}.`, 'Рекуррентная последовательность'),
    'Число членов прогрессии под заданной границей': p => translatedPrompt(p, /^Сколько членов арифметической прогрессии (.+?) не превышают (.+?)\?$/, (sequence, bound) => `How many terms of the arithmetic sequence ${sequence} are less than or equal to ${bound}?`, 'Число членов прогрессии под заданной границей'),
    'Конечная сумма геометрической прогрессии': p => translatedPrompt(p, /^В геометрической прогрессии (.+?)\. Найди сумму первых (.+?) членов\.$$/, (sequence, n) => `In a geometric sequence, ${sequence}. Find the sum of the first ${n} terms.`, 'Конечная сумма геометрической прогрессии'),
    'Средний член арифметической прогрессии': p => translatedPrompt(p, /^В арифметической прогрессии (.+?)\. Найди (.+?)\.$$/, (given, term) => `In an arithmetic sequence, ${given}. Find ${term}.`, 'Средний член арифметической прогрессии'),
    'Сравнение двух последовательностей': p => translatedPrompt(p, /^Даны (.+?) и (.+?)\. При каком наименьшем натуральном n выполняется (.+?)\?$/, (a, b, condition) => `Given ${a} and ${b}, what is the smallest positive integer n for which ${condition}?`, 'Сравнение двух последовательностей'),
    'Расстояние на координатной плоскости': p => translatedPrompt(p, /^Найди расстояние между точками (.+?) и (.+?)\.$$/, (a, b) => `Find the distance between points ${a} and ${b}.`, 'Расстояние на координатной плоскости'),
    'Параллельная прямая через точку': p => translatedPrompt(p, /^Какая прямая проходит через точку (.+?) и параллельна прямой (.+?)\?$/, (point, line) => `Which line passes through the point ${point} and is parallel to the line ${line}?`, 'Параллельная прямая через точку'),
    'Радиус окружности по уравнению': p => translatedPrompt(p, /^Окружность задана уравнением (.+?)\. Чему равен её радиус\?$/, equation => `A circle is defined by the equation ${equation}. What is its radius?`, 'Радиус окружности по уравнению'),
    'Фокусы эллипса': p => translatedPrompt(p, /^Найди фокусы эллипса (.+?)\.$$/, equation => `Find the foci of the ellipse ${equation}.`, 'Фокусы эллипса'),
    'Асимптоты гиперболы': p => translatedPrompt(p, /^Какие прямые являются асимптотами гиперболы (.+?)\?$/, equation => `What are the asymptotes of the hyperbola ${equation}?`, 'Асимптоты гиперболы'),
    'Фокус параболы': p => translatedPrompt(p, /^Найди координаты фокуса параболы (.+?)\.$$/, equation => `Find the coordinates of the focus of the parabola ${equation}.`, 'Фокус параболы'),
    'Расстояние в пространстве': p => translatedPrompt(p, /^Найди расстояние между (.+?) и (.+?)\.$$/, (a, b) => `Find the distance between ${a} and ${b}.`, 'Расстояние в пространстве'),
    'Середина отрезка в пространстве': p => translatedPrompt(p, /^Найди координаты середины отрезка с концами A\((.+?)\) и B\((.+?)\)\.$/, (a, b) => `Find the coordinates of the midpoint of the segment with endpoints A(${a}) and B(${b}).`, 'Середина отрезка в пространстве'),
    'Расстояние от точки до плоскости xy': p => translatedPrompt(p, /^Найди расстояние от точки P\((.+?)\) до плоскости xy\.$/, point => `Find the distance from point P(${point}) to the xy-plane.`, 'Расстояние от точки до плоскости xy'),
    'Площадь поверхности параллелепипеда': p => translatedPrompt(p, /^Объём прямоугольного параллелепипеда равен (.+?), два его ребра равны (.+?) и (.+?)\. Найди площадь полной поверхности\.$$/, (volume, a, b) => `A rectangular prism has volume ${volume}. Two of its edges are ${a} and ${b}. Find its total surface area.`, 'Площадь поверхности параллелепипеда'),
    'Объём прямоугольного параллелепипеда': p => translatedPrompt(p, /^Прямоугольный параллелепипед имеет рёбра (.+?), (.+?) и (.+?)\. Найди его объём\.$/, (a, b, c) => `A rectangular prism has edges ${a}, ${b}, and ${c}. Find its volume.`, 'Объём прямоугольного параллелепипеда'),
    'Диагональ прямоугольного параллелепипеда': p => translatedPrompt(p, /^Найди пространственную диагональ прямоугольного параллелепипеда с рёбрами (.+?), (.+?) и (.+?)\.$/, (a, b, c) => `Find the space diagonal of a rectangular prism with edges ${a}, ${b}, and ${c}.`, 'Диагональ прямоугольного параллелепипеда'),
    'Расстояние от точки до прямой': p => translatedPrompt(p, /^Окружность с центром (.+?) касается прямой (.+?)\. Найди радиус\.$$/, (center, line) => `A circle centered at ${center} is tangent to the line ${line}. Find its radius.`, 'Расстояние от точки до прямой'),
    'Точки пересечения прямой и параболы': p => translatedPrompt(p, /^Парабола (.+?) пересекает прямую (.+?)\. Найди ординату точки с большей абсциссой\.$$/, (parabola, line) => `The parabola ${parabola} intersects the line ${line}. Find the y-coordinate of the intersection point with the greater x-coordinate.`, 'Точки пересечения прямой и параболы'),
    'Линейная система': p => translatedPrompt(p, /^Реши систему (.+?), (.+?)\. Чему равно (.+?)\?$/, (first, second, expression) => `Solve the system ${first}, ${second}. What is ${expression}?`, 'Линейная система'),
    'Теорема Виета и квадраты корней': p => translatedPrompt(p, /^Найди сумму квадратов корней уравнения (.+?)\.$$/, equation => `Find the sum of the squares of the roots of the equation ${equation}.`, 'Теорема Виета и квадраты корней'),
    'Корни рационального уравнения': p => translatedPrompt(p, /^Найди множество корней уравнения (.+?)\.$$/, equation => `Find the solution set of the equation ${equation}.`, 'Корни рационального уравнения'),
    'Сумма логарифмов в уравнении': p => translatedPrompt(p, /^Реши уравнение (.+?)\.$$/, equation => `Solve the equation ${equation}.`, 'Сумма логарифмов в уравнении'),
    'Сумма корней уравнения с модулем': p => translatedPrompt(p, /^Чему равна сумма корней уравнения (.+?)\?$/, equation => `What is the sum of the roots of the equation ${equation}?`, 'Сумма корней уравнения с модулем'),
    'Умножение комплексных чисел': p => translatedPrompt(p, /^Вычисли (.+?)\.$/, expression => `Calculate ${expression}.`, 'Умножение комплексных чисел'),
    'Деление комплексных чисел': p => translatedPrompt(p, /^Вычисли (.+?)\.$/, expression => `Calculate ${expression}.`, 'Деление комплексных чисел'),
    'Модуль комплексного числа': p => translatedPrompt(p, /^Найди модуль комплексного числа (.+?)\.$$/, expression => `Find the modulus of the complex number ${expression}.`, 'Модуль комплексного числа'),
    'Перпендикулярные векторы': p => translatedPrompt(p, /^Векторы (.+?) и (.+?) перпендикулярны\. Найди (.+?)\.$$/, (a, b, value) => `The vectors ${a} and ${b} are perpendicular. Find ${value}.`, 'Перпендикулярные векторы'),
    'Линейная комбинация векторов': p => translatedPrompt(p, /^Даны (.+?) и (.+?)\. Найди квадрат длины вектора (.+?)\.$$/, (a, b, vector) => `Given ${a} and ${b}, find the squared magnitude of the vector ${vector}.`, 'Линейная комбинация векторов'),
    'Скалярное произведение в пространстве': p => translatedPrompt(p, /^Даны векторы a = \((.+?)\) и b = \((.+?)\)\. Найди их скалярное произведение\.$/, (a, b) => `Given vectors a = (${a}) and b = (${b}), find their dot product.`, 'Скалярное произведение в пространстве'),
    'Два выбора без возвращения': p => translatedPrompt(p, /^В коробке (.+?) красных и (.+?) синих шаров\. Наугад выбирают два шара без возвращения\. Какова вероятность выбрать два красных\?$/, (red, blue) => `A box contains ${red} red balls and ${blue} blue balls. Two balls are drawn at random without replacement. What is the probability that both are red?`, 'Два выбора без возвращения'),
    'Сумма на двух кубиках': p => translatedPrompt(p, /^Бросают два честных независимых кубика\. Какова вероятность, что сумма выпавших очков равна (.+?)\?$/, sum => `Two fair, independent dice are rolled. What is the probability that the sum of the numbers rolled is ${sum}?`, 'Сумма на двух кубиках'),
    'Хотя бы один успех': p => translatedPrompt(p, /^Вероятность неудачи в одной попытке равна (.+?)\. Какова вероятность хотя бы одного успеха в трёх независимых попытках\?$/, probability => `The probability of failure on one trial is ${probability}. What is the probability of at least one success in three independent trials?`, 'Хотя бы один успех'),
    'Ровно один успех в двух попытках': p => translatedPrompt(p, /^В каждой из двух независимых попыток вероятность успеха равна (.+?)\. Какова вероятность ровно одного успеха\?$/, probability => `The probability of success on each of two independent trials is ${probability}. What is the probability of exactly one success?`, 'Ровно один успех в двух попытках'),
    'Вероятность объединения событий': p => translatedPrompt(p, /^Даны (.+?), (.+?) и (.+?)\. Найди (.+?)\.$$/, (a, b, intersection, union) => `Given ${a}, ${b}, and ${intersection}, find ${union}.`, 'Вероятность объединения событий'),
    'Условная вероятность': p => translatedPrompt(p, /^Даны (.+?), (.+?), (.+?)\. Найди (.+?)\.$$/, (a, b, intersection, conditional) => `Given ${a}, ${b}, and ${intersection}, find ${conditional}.`, 'Условная вероятность'),
    'Среднее по таблице частот': p => translatedPrompt(p, /^Частоты значений (.+?), (.+?) и (.+?) равны соответственно (.+?), (.+?) и (.+?)\. Чему равно среднее арифметическое\?$/, (a, b, c, fa, fb, fc) => `The frequencies of the values ${a}, ${b}, and ${c} are ${fa}, ${fb}, and ${fc}, respectively. What is the arithmetic mean?`, 'Среднее по таблице частот'),
    'Дисперсия набора данных': p => translatedPrompt(p, /^Найди дисперсию трёх чисел (.+?), (.+?), (.+?), если сумма квадратов отклонений делится на (.+?)\.$$/, (a, b, c, count) => `Find the variance of the three numbers ${a}, ${b}, and ${c}, using the sum of squared deviations divided by ${count}.`, 'Дисперсия набора данных'),
    'Симметрия нормального распределения': p => translatedPrompt(p, /^X имеет нормальное распределение со средним (.+?)\. Известно, что (.+?)\. Найди (.+?)\.$$/, (mean, given, probability) => `X has a normal distribution with mean ${mean}. Given that ${given}, find ${probability}.`, 'Симметрия нормального распределения'),
    'Стандартизация нормального распределения': p => translatedPrompt(p, /^X имеет нормальное распределение со средним (.+?) и дисперсией (.+?)\. Как выразить (.+?) через стандартную нормальную величину Z\?$/, (mean, variance, probability) => `X has a normal distribution with mean ${mean} and variance ${variance}. How can ${probability} be expressed using the standard normal variable Z?`, 'Стандартизация нормального распределения'),
    'Количество элементов объединения': p => translatedPrompt(p, /^Для конечных множеств A и B известно, что \|A\| = (.+?), \|B\| = (.+?), \|A ∩ B\| = (.+?)\. Найди \|A ∪ B\|\.$/, (a, b, common) => `For finite sets A and B, |A| = ${a}, |B| = ${b}, and |A ∩ B| = ${common}. Find |A ∪ B|.`, 'Количество элементов объединения'),
    'Минимальное целое решение показательного неравенства': p => translatedPrompt(p, /^Найди наименьшее целое x, удовлетворяющее неравенству (.+?)\.$/, inequality => `Find the least integer x that satisfies the inequality ${inequality}.`, 'Минимальное целое решение показательного неравенства'),
    'Составная функция по формулам': p => translatedPrompt(p, /^Для функций f\(x\) = (.+?) и g\(x\) = (.+?) найди f\(g\((.+?)\)\)\.$/, (f, g, value) => `For the functions f(x) = ${f} and g(x) = ${g}, find f(g(${value})).`, 'Составная функция по формулам'),
    'Производная многочлена в точке': p => translatedPrompt(p, /^Найди производную функции (.+?) в точке x = (.+?)\.$/, (functionDefinition, x) => `Find the derivative of ${functionDefinition} at x = ${x}.`, 'Производная многочлена в точке'),
    'Производная степенной функции как функция': p => translatedPrompt(p, /^Найди производную функции (.+?) при x > 0\.$/, functionDefinition => `Find the derivative function of ${functionDefinition} for x > 0.`, 'Производная степенной функции как функция'),
    'Тригонометрическое тождество с дополнительным углом': p => translatedPrompt(p, /^Если (.+?), вычисли (.+?)\.$/, (given, expression) => `Given that ${given}, evaluate ${expression}.`, 'Тригонометрическое тождество с дополнительным углом'),
    'Пятый член арифметической прогрессии': p => translatedPrompt(p, /^В арифметической прогрессии a₁ = (.+?) и d = (.+?)\. Найди a₅\.$/, (first, difference) => `An arithmetic sequence has a₁ = ${first} and common difference d = ${difference}. Find a₅.`, 'Пятый член арифметической прогрессии'),
    'Расстояние от точки до плоскости yz': p => translatedPrompt(p, /^Найди расстояние от точки P\((.+?)\) до плоскости yz\.$/, point => `Find the distance from point P(${point}) to the yz-plane.`, 'Расстояние от точки до плоскости yz'),
    'Действительная часть сопряжённого числа': p => translatedPrompt(p, /^Если z = (.+?), чему равна действительная часть z̄\?$/, value => `If z = ${value}, what is the real part of z̄?`, 'Действительная часть сопряжённого числа'),
    'Длина вектора по координатам': p => translatedPrompt(p, /^Найди длину вектора a = \((.+?)\)\.$/, coordinates => `Find the magnitude of vector a = (${coordinates}).`, 'Длина вектора по координатам'),
    'Объём цилиндра': p => translatedPrompt(p, /^Цилиндр имеет радиус 2 и высоту (.+?)\. Найди объём\.$/, height => `A cylinder has radius 2 and height ${height}. Find its volume.`, 'Объём цилиндра'),
    'Уравнение окружности по центру и радиусу': p => translatedPrompt(p, /^Окружность имеет центр (.+?) и радиус 3\. Запиши её уравнение\.$/, center => `A circle has centre ${center} and radius 3. Write its equation.`, 'Уравнение окружности по центру и радиусу'),
    'Больший корень квадратного уравнения': p => translatedPrompt(p, /^Найди больший корень уравнения (.+?)\.$/, equation => `Find the greater root of the equation ${equation}.`, 'Больший корень квадратного уравнения'),
    'Медиана набора данных': p => translatedPrompt(p, /^Набор данных состоит из чисел (.+?)\. Найди медиану\.$/, values => `A data set consists of the values ${values}. Find its median.`, 'Медиана набора данных')
  };

  const lesson = (title, difficulty, theory, build) => ({ title, difficulty, theory, build });
  const families = {};

  const topicByLesson = {
    'Объединение множеств': 'sets',
    'Пересечение интервалов': 'sets',
    'Разность множеств': 'sets',
    'Линейное неравенство': 'inequalities',
    'Квадратное неравенство': 'inequalities',
    'Рациональное неравенство': 'inequalities',
    'Целые решения квадратного неравенства': 'inequalities',
    'Неравенство с модулем': 'inequalities',
    'Логарифмическое неравенство': 'inequalities',
    'Подсчёт кратных чисел': 'inequalities',
    'Обратная функция': 'elementary-functions',
    'Область определения': 'elementary-functions',
    'Минимум квадратичной функции': 'elementary-functions',
    'Значения функции при противоположных аргументах': 'elementary-functions',
    'Область значений показательной функции': 'elementary-functions',
    'Подстановка в составной аргумент': 'elementary-functions',
    'Производная и наклон касательной': 'calculus',
    'Уравнение касательной': 'calculus',
    'Знак производной': 'calculus',
    'Экстремум на отрезке': 'calculus',
    'Косинус двойного угла': 'trig',
    'Равные косинусы': 'trig',
    'Нули синуса': 'trig',
    'Тангенс суммы': 'trig',
    'Число решений уравнения с косинусом': 'trig',
    'Период тригонометрической функции': 'trig',
    'Область значений синусоиды': 'trig',
    'Область определения тангенса': 'trig',
    'Знак синуса половинного угла': 'trig',
    'Связь суммы синуса и косинуса с двойным углом': 'trig',
    'Член арифметической прогрессии': 'sequences',
    'Сумма арифметической прогрессии': 'sequences',
    'Знаменатель геометрической прогрессии': 'sequences',
    'Член последовательности по сумме': 'sequences',
    'Сумма бесконечной геометрической прогрессии': 'sequences',
    'Рекуррентная последовательность': 'sequences',
    'Число членов прогрессии под заданной границей': 'sequences',
    'Конечная сумма геометрической прогрессии': 'sequences',
    'Средний член арифметической прогрессии': 'sequences',
    'Сравнение двух последовательностей': 'sequences',
    'Расстояние на координатной плоскости': 'analytic-geometry',
    'Параллельная прямая через точку': 'analytic-geometry',
    'Радиус окружности по уравнению': 'analytic-geometry',
    'Фокусы эллипса': 'analytic-geometry',
    'Асимптоты гиперболы': 'analytic-geometry',
    'Фокус параболы': 'analytic-geometry',
    'Расстояние в пространстве': 'space-coordinates',
    'Середина отрезка в пространстве': 'space-coordinates',
    'Расстояние от точки до плоскости xy': 'space-coordinates',
    'Площадь поверхности параллелепипеда': 'solid-geometry',
    'Объём прямоугольного параллелепипеда': 'solid-geometry',
    'Диагональ прямоугольного параллелепипеда': 'solid-geometry',
    'Расстояние от точки до прямой': 'analytic-geometry',
    'Точки пересечения прямой и параболы': 'analytic-geometry',
    'Линейная система': 'algebra',
    'Теорема Виета и квадраты корней': 'algebra',
    'Корни рационального уравнения': 'algebra',
    'Сумма логарифмов в уравнении': 'algebra',
    'Сумма корней уравнения с модулем': 'algebra',
    'Умножение комплексных чисел': 'complex-numbers',
    'Деление комплексных чисел': 'complex-numbers',
    'Модуль комплексного числа': 'complex-numbers',
    'Перпендикулярные векторы': 'vectors',
    'Линейная комбинация векторов': 'vectors',
    'Скалярное произведение в пространстве': 'vectors',
    'Два выбора без возвращения': 'probability',
    'Сумма на двух кубиках': 'probability',
    'Хотя бы один успех': 'probability',
    'Ровно один успех в двух попытках': 'probability',
    'Вероятность объединения событий': 'probability',
    'Условная вероятность': 'probability',
    'Среднее по таблице частот': 'probability',
    'Дисперсия набора данных': 'probability',
    'Симметрия нормального распределения': 'probability',
    'Стандартизация нормального распределения': 'probability',
    'Количество элементов объединения': 'sets',
    'Минимальное целое решение показательного неравенства': 'inequalities',
    'Составная функция по формулам': 'elementary-functions',
    'Производная многочлена в точке': 'calculus',
    'Производная степенной функции как функция': 'calculus',
    'Тригонометрическое тождество с дополнительным углом': 'trig',
    'Пятый член арифметической прогрессии': 'sequences',
    'Расстояние от точки до плоскости yz': 'space-coordinates',
    'Действительная часть сопряжённого числа': 'complex-numbers',
    'Длина вектора по координатам': 'vectors',
    'Объём цилиндра': 'solid-geometry',
    'Уравнение окружности по центру и радиусу': 'analytic-geometry',
    'Больший корень квадратного уравнения': 'algebra',
    'Медиана набора данных': 'probability'
  };

  families.sets = [
    lesson('Объединение множеств', 'medium', [
      'Переведи «хотя бы одно» в объединение A ∪ B, а «оба» — в пересечение A ∩ B.',
      'Сложи размеры множеств и вычти размер пересечения. Общие элементы при сложении посчитаны дважды.',
      'Если нужны элементы вне объединения, вычти его размер из размера всего множества.'
    ], v => {
      const both = v + 4;
      const a = v + 12;
      const b = 2 * v + 14;
      const total = 4 * v + 39;
      const union = a + b - both;
      return question(`В группе ${total} учеников. Задачу A решили ${a}, задачу B — ${b}, обе — ${both}. Сколько учеников не решили ни одной задачи?`,
        total - union, [total - a - b, union, total - b], [
          `Сложим число решивших A и B. Получаем ${a} + ${b} = ${a + b}, но каждый из ${both} решивших обе задачи попал в сумму дважды.`,
          `В объединении ${a + b} − ${both} = ${union} учеников. Остальные не решили ни одной из задач.`,
          `Вычитаем из общего числа учеников: ${total} − ${union} = ${total - union}.`
        ]);
    }),
    lesson('Пересечение интервалов', 'easy', [
      'Найди часть числовой прямой, которая принадлежит обоим интервалам.',
      'Левая граница — большая из двух левых границ. Правая — меньшая из двух правых.',
      'Включай границу только тогда, когда число принадлежит обоим исходным интервалам.'
    ], v => {
      const left = -v - 1;
      const right = v + 1;
      return question(`Даны A = ${bounds(left - 4, right, true)} и B = ${bounds(left, right + 4, false, true)}. Найди A ∩ B.`,
        bounds(left, right), [bounds(left, right, true), bounds(left, right, false, true), bounds(left, right, true, true)], [
          `Общая часть начинается у ${num(left)} и заканчивается у ${right}. За этими границами хотя бы один интервал уже закончился или ещё не начался.`,
          `Число ${num(left)} исключено из B, а ${right} исключено из A. Оба конца в пересечении остаются открытыми.`,
          'Все числа строго между границами входят и в A, и в B.'
        ]);
    }),
    lesson('Разность множеств', 'hard', [
      'В разности A ∖ B оставь элементы A, которые не входят в B.',
      'На прямой вырежи отмеченный участок B из A. Если он внутри A, останутся два промежутка.',
      'Отдельно проверь точки на концах. Если число входит в B, его нужно вычеркнуть.'
    ], v => {
      const left = -v - 4;
      const right = v + 5;
      const a = bounds(left, right, false, true);
      const b = bounds(-2, v, true, true);
      const union = (includeCutEnds = false, includeRight = true) =>
        bounds(left, -2, false, includeCutEnds) + ' ∪ ' + bounds(v, right, includeCutEnds, includeRight);
      return question(`Даны A = ${a} и B = ${b}. Как выглядит A ∖ B?`,
        union(), [union(true), union(false, false), b], [
          `Вычёркиваем из A все числа от −2 до ${v}, включая оба конца, потому что B — замкнутый отрезок.`,
          `Слева внутри A остаются числа между ${num(left)} и −2, границы открыты. Справа остаются числа больше ${v} и не больше ${right}.`,
          `Число ${right} входит в A и не входит в B, поэтому справа ставим квадратную скобку.`
        ]);
    }),
    lesson('Линейное неравенство', 'easy', [
      'Перенеси постоянные слагаемые на одну сторону, чтобы остался член с x.',
      'При делении на положительное число знак сохраняется. При делении на отрицательное число знак меняется на противоположный.',
      'Если требуется целое число, проверь границу. Например, при x < 5 наибольшее целое — 4.'
    ], v => {
      const coefficient = v + 2;
      const limit = v + 1;
      const rhs = 3 - coefficient * limit;
      return question(`Какое наибольшее целое число удовлетворяет неравенству 3 − ${coefficient}x > ${num(rhs)}?`,
        v, [v + 1, v - 1, v + 2], [
          `Вычтем 3 из обеих частей: −${coefficient}x > −${coefficient * limit}.`,
          `Разделим на отрицательное число −${coefficient}. Строгий знак меняет направление, поэтому x < ${limit}.`,
          `Граница ${limit} не входит. Наибольшее целое левее неё — ${v}.`
        ]);
    }),
    lesson('Квадратное неравенство', 'medium', [
      'Найди корни квадратного трёхчлена. Они делят числовую прямую на интервалы постоянного знака.',
      'Для положительного старшего коэффициента при двух различных корнях знак между ними отрицательный, снаружи положительный.',
      'Добавляй корни, когда знак неравенства нестрогий и выражение в этих точках равно нулю.'
    ], v => {
      const r = v + 1;
      const s = v + 5;
      const outside = bounds('−∞', r, false, true) + ' ∪ ' + bounds(s, '+∞', true);
      return question(`Реши неравенство x² − ${r + s}x + ${r * s} ≤ 0.`,
        bounds(r, s, true, true), [bounds(r, s), outside, bounds('−∞', s, false, true)], [
          `Числа ${r} и ${s} дают сумму ${r + s} и произведение ${r * s}. Поэтому трёхчлен равен (x − ${r})(x − ${s}).`,
          `Между корнями первый множитель положителен, второй отрицателен. Снаружи у обоих множителей одинаковый знак, поэтому произведение там положительно.`,
          'Мы ищем произведение меньше или равное нулю, поэтому включаем оба корня.'
        ]);
    }),
    lesson('Рациональное неравенство', 'hard', [
      'Отметь отдельно нули числителя и нули знаменателя. Вторые исключаются всегда.',
      'Проверь знак дроби на каждом полученном интервале по знакам числителя и знаменателя.',
      'При нестрогом знаке добавь подходящие нули числителя. Точки разрыва не добавляй.'
    ], v => {
      const r = v + 1;
      const s = v + 2;
      const low = bounds('−∞', -s);
      return question(`Реши неравенство (x − ${r})/(x + ${s}) ≥ 0.`,
        low + ' ∪ ' + bounds(r, '+∞', true),
        [low + ' ∪ ' + bounds(r, '+∞'), bounds(-s, r, false, true), bounds('−∞', -s, false, true) + ' ∪ ' + bounds(r, '+∞', true)], [
          `Из знаменателя получаем запрет x ≠ −${s}. Числитель равен нулю при x = ${r}.`,
          `Слева от −${s} оба выражения отрицательны. Между −${s} и ${r} числитель отрицателен, а знаменатель положителен. Правее ${r} оба выражения положительны.`,
          `Берём два внешних интервала. Точку ${r} включаем, а −${s} исключаем из-за деления на ноль.`
        ]);
    }),
    lesson('Целые решения квадратного неравенства', 'medium', [
      'Найди границы области, где произведение линейных множителей имеет нужный знак.',
      'Переведи строгие границы в первое и последнее подходящее целое.',
      'Число целых от m до n включительно равно n − m + 1.'
    ], v => {
      const left = -v - 2;
      const right = 2 * v + 3;
      const count = right - left - 1;
      return question(`Сколько целых решений у неравенства (x + ${-left})(x − ${right}) < 0?`,
        count, [count - 1, count + 1, count + 2], [
          `Корни — ${num(left)} и ${right}. У двух множителей разные знаки строго между корнями.`,
          `Границы не включаем. Целые идут от ${num(left + 1)} до ${right - 1} включительно.`,
          `Считаем оба края списка: (${right - 1}) − (${num(left + 1)}) + 1 = ${count}.`
        ]);
    }),
    lesson('Неравенство с модулем', 'medium', [
      'Условие |A| < c при c > 0 равносильно −c < A < c.',
      'Делай каждую операцию сразу со всеми тремя частями двойного неравенства.',
      'Если границы строгие, используй круглые скобки в ответе.'
    ], v => {
      const middle = 2 * v + 1;
      return question(`Найди множество решений |2x − ${middle}| < 3.`,
        bounds(v - 1, v + 2), [bounds(v - 1, v + 2, true, true), bounds(v, v + 2), bounds('−∞', v - 1) + ' ∪ ' + bounds(v + 2, '+∞')], [
          `Модуль меньше 3 означает −3 < 2x − ${middle} < 3.`,
          `Прибавляем ${middle}: ${middle - 3} < 2x < ${middle + 3}. Делим на 2, знак не меняется.`,
          `Получаем ${v - 1} < x < ${v + 2}. Оба граничных числа дают модуль 3 и исключаются.`
        ]);
    }),
    lesson('Логарифмическое неравенство', 'hard', [
      'Сначала выпиши область допустимых значений. Аргумент логарифма должен быть строго положительным.',
      'Запиши правую часть тоже как логарифм с тем же основанием.',
      'При основании между 0 и 1 логарифм убывает. При сравнении аргументов переверни знак и пересекай ответ с ОДЗ.'
    ], v => question(`Реши неравенство log₁⁄₂(x − ${v}) ≥ −2.`,
      bounds(v, v + 4, false, true), [bounds(v + 4, '+∞', true), bounds(v, v + 4, true, true), bounds(v, v + 2, false, true)], [
        `Аргумент положителен при x > ${v}.`,
        'Так как (1/2)⁻² = 4, справа можно записать log₁⁄₂(4). Логарифм с таким основанием убывает.',
        `После сравнения аргументов получаем x − ${v} ≤ 4. С учётом ОДЗ это ${v} < x ≤ ${v + 4}.`
      ])),
    lesson('Подсчёт кратных чисел', 'hard', [
      'Чисел, кратных d, от 1 до N ровно ⌊N/d⌋.',
      'Числа, кратные одновременно p и q, кратны их наименьшему общему кратному.',
      'Посчитай объединение по формуле включений и исключений и вычти его размер из N.'
    ], v => {
      const m = v + 2;
      const limit = 6 * m;
      return question(`Сколько целых чисел от 1 до ${limit} включительно не делятся ни на 2, ни на 3?`,
        2 * m, [m, 3 * m, 4 * m], [
          `Кратных 2 ровно ${3 * m}, кратных 3 ровно ${2 * m}. Числа, делящиеся на оба, кратны 6. Таких ${m}.`,
          `Делятся хотя бы на одно из чисел: ${3 * m} + ${2 * m} − ${m} = ${4 * m}.`,
          `Не делятся ни на одно: ${limit} − ${4 * m} = ${2 * m}.`
        ]);
    })
  ];

  families.functions = [
    lesson('Обратная функция', 'medium', [
      'Запиши y = f(x) и вырази x через y.',
      'Поменяй названия переменных. Выражение для нового y — это f⁻¹(x).',
      'Проверь формулу композицией: f(f⁻¹(x)) должно давать x.'
    ], v => {
      const a = v + 2;
      const b = v + 4;
      return question(`Какова обратная функция для f(x) = ${a}x − ${b}?`,
        `f⁻¹(x) = (x + ${b})/${a}`,
        [`f⁻¹(x) = (x − ${b})/${a}`, `f⁻¹(x) = x/${a} + ${b}`, `f⁻¹(x) = ${a}(x + ${b})`], [
          `Запишем y = ${a}x − ${b}. Прибавим ${b}, затем разделим на ${a}. Получаем x = (y + ${b})/${a}.`,
          `Обратная функция берёт прежний результат как аргумент. Меняем обозначения: f⁻¹(x) = (x + ${b})/${a}.`,
          `Проверка: ${a} · (x + ${b})/${a} − ${b} = x.`
        ]);
    }),
    lesson('Область определения', 'hard', [
      'Собери ограничения от каждого выражения. Под квадратным корнем нужно число ≥ 0, в знаменателе — число ≠ 0.',
      'Реши каждое ограничение и найди их пересечение.',
      'Ноль под корнем разрешён, если он не вызывает деления на ноль.'
    ], v => {
      const end = v + 2;
      const left = bounds('−∞', v);
      return question(`Найди область определения f(x) = √(${2 * end} − 2x)/(x − ${v}).`,
        left + ' ∪ ' + bounds(v, end, false, true),
        [bounds('−∞', end, false, true), left + ' ∪ ' + bounds(v, end), bounds(end, '+∞', true)], [
          `Корень определён, когда ${2 * end} − 2x ≥ 0. Отсюда x ≤ ${end}.`,
          `Знаменатель равен нулю при x = ${v}, вычёркиваем это число из найденного множества.`,
          `При x = ${end} корень равен нулю, а знаменатель равен 2, поэтому правую границу включаем.`
        ]);
    }),
    lesson('Минимум квадратичной функции', 'medium', [
      'Выдели полный квадрат и запиши функцию как a(x − h)² + k.',
      'Если a > 0, наименьшее значение равно k. Оно достигается при x = h.',
      'Различай аргумент минимума h и значение функции k.'
    ], v => {
      const h = v + 1;
      const k = 2 * v + 3;
      return question(`Чему равно наименьшее значение f(x) = 2x² − ${4 * h}x + ${2 * h * h + k} на ℝ?`,
        k, [h, 2 * h * h + k, -k], [
          `Вынесем 2 из первых двух членов: 2(x² − ${2 * h}x). Чтобы получить квадрат (x − ${h})², внутри нужны ещё ${h * h}.`,
          `Из свободного члена вычитаем ${2 * h * h}. Получаем f(x) = 2(x − ${h})² + ${k}.`,
          `Первый член неотрицателен и становится нулём при x = ${h}. Значение f в этой точке равно ${k}.`
        ]);
    }),
    lesson('Значения функции при противоположных аргументах', 'easy', [
      'Подставляй отрицательный аргумент в скобках, особенно в степенях.',
      'Чётные степени совпадают при x и −x. Нечётные степени меняют знак.',
      'При вычитании f(x) − f(−x) раскрой вторые скобки с минусом.'
    ], v => {
      const a = v + 2;
      const b = v + 3;
      const x = v + 1;
      const value = -2 * b * x;
      return question(`Если f(x) = ${a}x² − ${b}x + 5, чему равно f(${x}) − f(−${x})?`,
        value, [-value, value / 2, 0], [
          `f(${x}) = ${a} · ${x}² − ${b} · ${x} + 5. При x = −${x} квадрат остаётся тем же, а линейный член становится положительным.`,
          'Вычитаем целиком второе значение. Квадратные части и числа 5 сокращаются.',
          `Остаётся −2 · ${b} · ${x} = ${num(value)}.`
        ]);
    }),
    lesson('Область значений показательной функции', 'medium', [
      'Для a > 0 и a ≠ 1 выражение aˣ принимает все положительные значения.',
      'Учитывай множитель перед степенью и сдвиг по вертикали. Умножение на отрицательное число разворачивает диапазон.',
      'Значение горизонтальной асимптоты не достигается, если для него понадобилась бы нулевая степень как значение aˣ.'
    ], v => {
      const top = v + 2;
      return question(`Найди область значений функции f(x) = ${top} − 2ˣ на ℝ.`,
        bounds('−∞', top), [bounds('−∞', top, false, true), bounds(top, '+∞'), bounds(0, top)], [
          'Для любого действительного x величина 2ˣ положительна и пробегает весь интервал (0; +∞).',
          `После вычитания из ${top} получаются все значения строго меньше ${top}. Сверху значение приближается к ${top} при x → −∞.`,
          `Точка ${top} не достигается, потому что равенство f(x) = ${top} потребовало бы 2ˣ = 0.`
        ]);
    }),
    lesson('Подстановка в составной аргумент', 'medium', [
      'Приравняй выражение внутри f к аргументу из вопроса.',
      'Найди x из получившегося уравнения.',
      'Подставь найденный x в правую часть заданного равенства.'
    ], v => {
      const a = v + 2;
      const b = v + 3;
      const value = -3 * a - b;
      return question(`Для всех x выполняется f(2x + ${a}) = 3x − ${b}. Чему равно f(−${a})?`,
        value, [-b, 3 * a - b, -6 * a - b], [
          `Чтобы внутри f появился аргумент −${a}, приравниваем 2x + ${a} к −${a}.`,
          `Получаем 2x = −${2 * a}, значит x = −${a}.`,
          `Подставляем в правую часть: 3 · (−${a}) − ${b} = ${num(value)}.`
        ]);
    }),
    lesson('Производная и наклон касательной', 'medium', [
      'Наклон касательной в точке с абсциссой a равен f′(a).',
      'Дифференцируй по слагаемым: (xⁿ)′ = n·xⁿ⁻¹, производная константы равна нулю.',
      'Подставь абсциссу в производную после дифференцирования.'
    ], v => {
      const x = v + 2;
      const value = 3 * x * x - 4 * x + v;
      return question(`Найди угловой коэффициент касательной к f(x) = x³ − 2x² + ${v}x в точке x = ${x}.`,
        value, [value - v, 3 * x * x - 2 * x + v, x ** 3 - 2 * x * x + v * x], [
          `Дифференцируем слагаемые: f′(x) = 3x² − 4x + ${v}.`,
          `В точке x = ${x} наклон равен f′(${x}) = ${3 * x * x} − ${4 * x} + ${v}.`,
          `Вычисляем значение производной: ${value}.`
        ]);
    }),
    lesson('Уравнение касательной', 'hard', [
      'Найди точку касания (a; f(a)) и наклон m = f′(a).',
      'Запиши уравнение касательной как y = f(a) + m(x − a).',
      'При подстановке новой абсциссы используй эту прямую. Значение исходной функции вне точки касания обычно другое.'
    ], v => {
      const a = v + 1;
      const y = a * a - v * a + v;
      const slope = 2 * a - v;
      const value = y + 2 * slope;
      return question(`Проведена касательная к f(x) = x² − ${v}x + ${v} в точке с абсциссой ${a}. Чему равна ордината на этой касательной при x = ${a + 2}?`,
        value, [y, value + 4, y + slope], [
          `Сначала найдём координату точки касания: f(${a}) = ${a}² − ${v} · ${a} + ${v} = ${y}.`,
          `Производная f′(x) = 2x − ${v}. Поэтому наклон касательной равен f′(${a}) = ${slope}.`,
          `Новая абсцисса больше на 2, значит по прямой ордината изменяется на 2 · ${slope}. Получаем ${y} + ${2 * slope} = ${value}.`
        ]);
    }),
    lesson('Знак производной', 'hard', [
      'Найди производную и выпиши неравенство, которое спрашивают в условии.',
      'Реши неравенство для f′(x). В задаче о знаке f′ < 0 точки с f′ = 0 исключаются.',
      'Отрицательная производная на интервале означает, что исходная функция на нём убывает.'
    ], v => {
      const a = v + 1;
      return question(`На каком промежутке производная функции f(x) = (x − ${a})³ − 12(x − ${a}) отрицательна?`,
        bounds(a - 2, a + 2),
        [bounds(a - 2, a + 2, true, true), bounds(a - 4, a + 4), bounds('−∞', a - 2) + ' ∪ ' + bounds(a + 2, '+∞')], [
          `Производная равна 3(x − ${a})² − 12. У внутреннего выражения x − ${a} производная равна 1.`,
          `Условие f′(x) < 0 даёт (x − ${a})² < 4, то есть −2 < x − ${a} < 2.`,
          `Прибавляем ${a} ко всем частям. Границы исключаем, потому что в них производная равна нулю.`
        ]);
    }),
    lesson('Экстремум на отрезке', 'hard', [
      'Найди производную и все её нули внутри отрезка.',
      'Подставь во f найденные точки и оба конца отрезка.',
      'Сравни значения f. На замкнутом отрезке минимум может оказаться и на границе.'
    ], v => {
      const m = v + 1;
      const cubed = m ** 3;
      return question(`Найди наименьшее значение f(x) = x³ − ${3 * m * m}x на отрезке [0; ${2 * m}].`,
        -2 * cubed, [0, -cubed, 2 * cubed], [
          `f′(x) = 3x² − ${3 * m * m}. Нули производной равны ±${m}, но на отрезке лежит только ${m}.`,
          `У левого края f(0) = 0. Внутри f(${m}) = ${cubed} − ${3 * cubed} = ${num(-2 * cubed)}.`,
          `У правого края f(${2 * m}) = ${8 * cubed} − ${6 * cubed} = ${2 * cubed}. Из трёх значений наименьшее — ${num(-2 * cubed)}.`
        ]);
    })
  ];

  families.trig = [
    lesson('Косинус двойного угла', 'easy', [
      'Если известен cos α, используй cos 2α = 2cos² α − 1.',
      'При возведении отрицательной дроби в квадрат знака минус больше нет.',
      'Приведи к общему знаменателю, сократи ответ и проверь, что он находится между −1 и 1.'
    ], v => {
      const a = v + 1;
      const b = v + 3;
      const d = b * b;
      const numerator = 2 * a * a - d;
      return question(`Известно, что cos α = −${a}/${b}. Вычисли cos 2α.`,
        fraction(numerator, d), [fraction(-numerator, d), fraction(a * a, d), fraction(-a * a, d)], [
          `Подставляем cos α в формулу cos 2α = 2cos² α − 1. Квадрат дроби равен ${a * a}/${d}.`,
          `Удваиваем квадрат и вычитаем 1: (${2 * a * a} − ${d})/${d}.`,
          `После сокращения получается ${fraction(numerator, d)}. Значение находится в диапазоне косинуса.`
        ]);
    }),
    lesson('Равные косинусы', 'medium', [
      'На окружности одинаковый косинус у углов с одинаковой горизонтальной координатой.',
      'Если один угол θ в пределах полного оборота, второй угол в этом обороте равен 360° − θ.',
      'Оставь только углы из нужного диапазона и сравни их, если просят наименьший.'
    ], v => {
      const angle = 190 + 10 * v;
      const small = 360 - angle;
      return question(`Каков наименьший угол α из (0°; 360°), для которого cos α = cos ${angle}°?`,
        `${small}°`, [`${angle}°`, `${angle - 190}°`, `${angle - 20}°`], [
          `В пределах оборота угол ${angle}° отражается относительно горизонтальной оси в угол 360° − ${angle}° = ${small}°.`,
          `У этих двух точек одинаковая горизонтальная координата, так что оба угла дают нужный косинус.`,
          `Из ${small}° и ${angle}° меньший угол — ${small}°.`
        ]);
    }),
    lesson('Нули синуса', 'easy', [
      'В градусах sin x = 0 тогда и только тогда, когда x кратен 180°.',
      'Преобразуй границы интервала в ограничение для целого номера k в формуле x = 180°·k.',
      'Посчитай целые номера с учётом того, включены ли концы.'
    ], v => {
      const end = 180 * v + 30;
      return question(`Сколько решений уравнения sin x = 0 на отрезке [−30°; ${end}°]?`,
        v + 1, [v, v + 2, 2 * v + 2], [
          `Запишем x = 180°·k и подставим в условие −30° ≤ x ≤ ${end}°.`,
          `k = −1 не подходит, потому что −180° левее интервала. k = ${v + 1} тоже не подходит, потому что ${(v + 1) * 180}° правее.`,
          `Подходят k от 0 до ${v} включительно. Нулевой номер тоже считается, поэтому решений ${v + 1}.`
        ]);
    }),
    lesson('Тангенс суммы', 'medium', [
      'Используй tan(α + β) = (tan α + tan β)/(1 − tan α·tan β), когда тангенсы определены и знаменатель не равен нулю.',
      'Для β = 45° подставь tan β = 1.',
      'Приведи числитель и знаменатель к общему знаменателю и сократи дробь.'
    ], v => {
      const a = v + 2;
      return question(`Если tan α = ${a}/${a + 1}, чему равно tan(α + 45°)?`,
        2 * a + 1, [2 * a - 1, a + 1, '1/' + (2 * a + 1)], [
          `Обозначим t = ${a}/${a + 1}. По формуле сложения получается (t + 1)/(1 − t).`,
          `Числитель равен ${2 * a + 1}/${a + 1}, а знаменатель равен 1/${a + 1} и отличен от нуля.`,
          `Делим дроби с одинаковыми знаменателями. Остаётся ${2 * a + 1}.`
        ]);
    }),
    lesson('Число решений уравнения с косинусом', 'hard', [
      'Найди углы на одном обороте, которые дают нужный косинус.',
      'Каждое из этих решений повторяется через 360°. Посчитай, сколько членов каждой серии попадает в промежуток.',
      'У замкнутого отрезка проверяй оба конца. Решение ровно на границе может добавить ещё один корень.'
    ], v => {
      const end = 360 * v + 60;
      return question(`Сколько решений уравнения cos x = 1/2 на отрезке [60°; ${end}°]?`,
        2 * v + 1, [2 * v, 2 * v + 2, v], [
          'В пределах одного оборота подходят 60° и 300°. Каждая серия затем повторяется через 360°.',
          `Для 60° + 360°·k подходят k = 0, …, ${v}. Последний угол равен правому концу отрезка. Всего ${v + 1} значений.`,
          `Для 300° + 360°·k подходят k от 0 до ${v - 1}. Это ещё ${v} значений. Складываем: ${v + 1} + ${v} = ${2 * v + 1}.`
        ]);
    }),
    lesson('Период тригонометрической функции', 'medium', [
      'Синус и косинус повторяются, когда их аргумент меняется на 2π.',
      'У функции sin(kx + b) наименьший положительный период по x равен 2π/|k|.',
      'Постоянный сдвиг внутри скобок не меняет длину периода.'
    ], v => {
      const k = v + 2;
      return question(`Найди наименьший положительный период y = sin(${k}x + π/3).`,
        piRatio(2, k), [piRatio(1, k), piRatio(4, k), '2π'], [
          `Если увеличить x на T, аргумент синуса увеличится на ${k}T. Слагаемое π/3 при вычитании аргументов сокращается.`,
          `Наименьшее подходящее приращение аргумента — 2π. Решаем ${k}T = 2π.`,
          `Делим на ${k} и, если возможно, сокращаем дробь.`
        ]);
    }),
    lesson('Область значений синусоиды', 'easy', [
      'Синус и косинус принимают все значения от −1 до 1.',
      'У функции A·cos(kx + b) + d при k ≠ 0 амплитуда равна |A|, а середина диапазона равна d.',
      'Границы диапазона включаются. Проверь их подстановкой −1 и 1 вместо косинуса.'
    ], v => {
      const a = v + 2;
      return question(`Какова область значений y = 3 − ${a}cos(2x) при x ∈ ℝ?`,
        bounds(3 - a, 3 + a, true, true),
        [bounds(-a, a, true, true), bounds(3 - a, 3 + a), bounds(3 - 2 * a, 3 + 2 * a, true, true)], [
          `Величина −${a}cos(2x) лежит между −${a} и ${a}, включая оба края.`,
          `Прибавляем 3 и сдвигаем оба края: получаем числа от ${num(3 - a)} до ${3 + a}.`,
          'При cos(2x) = 1 достигается нижний край, при cos(2x) = −1 — верхний.'
        ]);
    }),
    lesson('Область определения тангенса', 'hard', [
      'Тангенс — это sin u / cos u. Он не определён при u = π/2 + πk, k ∈ ℤ.',
      'Приравняй аргумент данной функции к этому выражению.',
      'Вырази x. При делении на коэффициент раздели и постоянный член, и шаг между точками.'
    ], v => {
      const a = v + 2;
      const correct = `x ≠ ${piRatio(3, 4 * a)} + k·${piRatio(1, a)}, k ∈ ℤ`;
      return question(`Найди область определения функции y = tan(${a}x − π/4).`,
        correct,
        [`x ≠ ${piRatio(1, 4 * a)} + k·${piRatio(1, a)}, k ∈ ℤ`, `x ≠ ${piRatio(3, 4 * a)} + k·${piRatio(2, a)}, k ∈ ℤ`, `x ≠ ${piRatio(1, 2 * a)} + k·${piRatio(1, a)}, k ∈ ℤ`], [
          `Запрещённые аргументы тангенса дают уравнение ${a}x − π/4 = π/2 + πk.`,
          `Прибавляем π/4: ${a}x = 3π/4 + πk.`,
          `Делим оба слагаемых на ${a}. Из области определения вычёркиваем все получившиеся значения при целых k.`
        ]);
    }),
    lesson('Знак синуса половинного угла', 'hard', [
      'Найди квадрат синуса по формуле sin²(α/2) = (1 − cos α)/2.',
      'По границам для α найди интервал для α/2 и определи знак синуса в нём.',
      'Возьми корень с нужным знаком и проверь квадрат подстановкой.'
    ], v => {
      const a = v + 1;
      const b = v + 3;
      const squared = fraction(a * a, b * b);
      const cosine = fraction(b * b - 2 * a * a, b * b);
      return question(`Пусть 2π < α < 3π и cos α = ${cosine}. Чему равен sin(α/2)?`,
        fraction(-a, b), [fraction(a, b), squared, fraction(-a * a, b * b)], [
          `По формуле половинного угла sin²(α/2) = (1 − cos α)/2 = ${squared}.`,
          'Из 2π < α < 3π следует π < α/2 < 3π/2. Это третья четверть, где синус отрицателен.',
          `Из двух корней выбираем отрицательный: ${fraction(-a, b)}.`
        ]);
    }),
    lesson('Связь суммы синуса и косинуса с двойным углом', 'medium', [
      'Возведи сумму в квадрат по формуле (a + b)² = a² + 2ab + b².',
      'Заменяй sin² α + cos² α на 1, а 2sin α cos α — на sin 2α.',
      'Вырази искомый синус и проверь, что его значение лежит в [−1; 1].'
    ], v => {
      const numerator = v + 5;
      const denominator = 11;
      const answer = numerator - denominator;
      return question(`Известно, что (sin α + cos α)² = ${fraction(numerator, denominator)}. Найди sin 2α.`,
        fraction(answer, denominator), [fraction(answer - 1, denominator), fraction(answer + 2, denominator), fraction(answer + 4, denominator)], [
          'Раскрываем квадрат: sin² α + 2sin α cos α + cos² α.',
          'Сумма квадратов равна 1, а удвоенное произведение равно sin 2α. Левая часть сводится к 1 + sin 2α.',
          `Вычитаем 1 из ${fraction(numerator, denominator)}. Получаем ${fraction(answer, denominator)}.`
        ]);
    })
  ];

  families.sequences = [
    lesson('Член арифметической прогрессии', 'medium', [
      'Разность d — это изменение за один переход к следующему члену.',
      'Между членами aₚ и aₙ ровно n − p переходов, поэтому aₙ = aₚ + (n − p)d.',
      'При движении назад n − p отрицательно.'
    ], v => {
      const p = 4;
      const index = v + 8;
      const first = 2 * v + 5;
      const diff = v + 2;
      const steps = index - p;
      const answer = first + steps * diff;
      return question(`В арифметической прогрессии a₄ = ${first} и d = ${diff}. Найди a(${index}), член с номером ${index}.`,
        answer, [answer - diff, answer + diff, first + index * diff], [
          `От номера 4 до ${index} нужно сделать ${index} − 4 = ${steps} переходов.`,
          `За каждый переход прибавляется ${diff}. Общая прибавка равна ${steps} · ${diff} = ${steps * diff}.`,
          `Прибавляем её к a₄: ${first} + ${steps * diff} = ${answer}.`
        ]);
    }),
    lesson('Сумма арифметической прогрессии', 'hard', [
      'По двум членам найди разность: d = (aₘ − aₚ)/(m − p).',
      'Восстанови первый и последний члены нужной части прогрессии.',
      'Умножь среднее первого и последнего на число членов: Sₙ = n(a₁ + aₙ)/2.'
    ], v => {
      const a = v + 1;
      const d = v + 2;
      const a3 = a + 2 * d;
      const a8 = a + 7 * d;
      const n = v + 9;
      const end = a + (n - 1) * d;
      const answer = n * (a + end) / 2;
      return question(`В арифметической прогрессии a₃ = ${a3}, a₈ = ${a8}. Найди сумму первых ${n} членов.`,
        answer, [2 * answer, answer - end, answer + end + d], [
          `Между третьим и восьмым членами 5 переходов. Разность d = (${a8} − ${a3})/5 = ${d}.`,
          `Первый член равен ${a3} − 2 · ${d} = ${a}. Последний из нужных членов равен ${a} + ${n - 1} · ${d} = ${end}.`,
          `Используем формулу суммы: ${n} · (${a} + ${end})/2 = ${answer}.`
        ]);
    }),
    lesson('Знаменатель геометрической прогрессии', 'hard', [
      'В геометрической прогрессии каждый переход умножает член на q.',
      'Если aₚ ≠ 0, то aₘ/aₚ = qᵐ⁻ᵖ. Разность номеров показывает степень.',
      'Извлеки соответствующий корень и учти знак знаменателя из условия.'
    ], v => {
      const q = v + 2;
      const a2 = v + 4;
      const a5 = a2 * q ** 3;
      return question(`В геометрической прогрессии a₂ = ${a2} и a₅ = ${a5}. Найди знаменатель q.`,
        q, [q * q, -q, q ** 3], [
          'От второго члена до пятого три перехода. Значит, a₅ = a₂·q³.',
          `Делим: q³ = ${a5}/${a2} = ${q ** 3}.`,
          `Кубический корень сохраняет знак. Получаем q = ${q}.`
        ]);
    }),
    lesson('Член последовательности по сумме', 'medium', [
      'Sₙ — сумма от a₁ до aₙ включительно.',
      'Чтобы выделить aₙ для n ≥ 2, вычти Sₙ₋₁ из Sₙ.',
      'Вычисли обе суммы отдельно, чтобы не перепутать n и n − 1.'
    ], v => {
      const n = v + 4;
      const c = v + 1;
      const end = n * (3 * n + c);
      const previous = (n - 1) * (3 * (n - 1) + c);
      return question(`Дана сумма первых n членов Sₙ = n(3n + ${c}). Найди член с номером ${n}.`,
        end - previous, [end, end - previous + 6, end - previous - 6], [
          `Сумма первых ${n} членов равна ${n} · (3 · ${n} + ${c}) = ${end}.`,
          `Сумма первых ${n - 1} членов равна ${n - 1} · (3 · ${n - 1} + ${c}) = ${previous}.`,
          `Вычитаем. Все предыдущие члены сокращаются и остаётся ${end} − ${previous} = ${end - previous}.`
        ]);
    }),
    lesson('Сумма бесконечной геометрической прогрессии', 'medium', [
      'Проверь, что |q| < 1. Только тогда ненулевые члены геометрической прогрессии дают конечную сумму.',
      'Подставь первый член и знаменатель в S = a₁/(1 − q).',
      'Если q отрицателен, в знаменателе получается 1 + |q|.'
    ], v => {
      const a = v + 4;
      const d = v + 2;
      return question(`Первый член бесконечной геометрической прогрессии равен ${a}, знаменатель q = −1/${d}. Найди её сумму.`,
        fraction(a * d, d + 1), [fraction(a * d, d - 1), num(a), fraction(-a * d, d + 1)], [
          `Знаменатель по модулю равен 1/${d} < 1, поэтому сумма существует.`,
          `В знаменателе формулы S = a₁/(1 − q) получаем 1 − (−1/${d}) = ${d + 1}/${d}.`,
          `Делим ${a} на эту дробь. Результат равен ${fraction(a * d, d + 1)}.`
        ]);
    }),
    lesson('Рекуррентная последовательность', 'hard', [
      'Рекуррентная формула связывает каждый новый член с предыдущим. Начинай с указанного первого члена.',
      'Подставляй дроби полностью. При взятии обратной дроби меняются местами числитель и знаменатель.',
      'Записывай номера членов отдельно, чтобы не остановиться на один шаг раньше.'
    ], v => {
      const d = v + 1;
      return question(`Дано a₁ = ${d + 1}/${d} и aₙ₊₁ = 2 − 1/aₙ. Чему равно a₄?`,
        fraction(d + 4, d + 3), [fraction(d + 3, d + 2), fraction(d + 5, d + 4), fraction(d + 3, d + 4)], [
          `По формуле a₂ = 2 − ${d}/${d + 1} = ${d + 2}/${d + 1}.`,
          `Теперь a₃ = 2 − ${d + 1}/${d + 2} = ${d + 3}/${d + 2}.`,
          `Последняя подстановка: a₄ = 2 − ${d + 2}/${d + 3} = ${d + 4}/${d + 3}.`
        ]);
    }),
    lesson('Число членов прогрессии под заданной границей', 'medium', [
      'Вырази n-й член через a₁ и d.',
      'Составь неравенство относительно n. «Не превышает» означает ≤.',
      'Номера начинаются с 1. У возрастающей прогрессии число подходящих членов равно наибольшему допустимому номеру.'
    ], v => {
      const first = v + 1;
      const count = v + 9;
      const rest = v % 3;
      const bound = first + 3 * (count - 1) + rest;
      return question(`Сколько членов арифметической прогрессии ${first}, ${first + 3}, ${first + 6}, … не превышают ${bound}?`,
        count, [count - 1, count + 1, count + 2], [
          `Общий член равен ${first} + 3(n − 1). Требуем ${first} + 3(n − 1) ≤ ${bound}.`,
          `После вычитания и деления получаем n − 1 ≤ ${bound - first}/3. Целая часть дроби равна ${count - 1}.`,
          `Наибольший допустимый номер n = ${count}. Подходят все номера от 1 до ${count}.`
        ]);
    }),
    lesson('Конечная сумма геометрической прогрессии', 'medium', [
      'Если q ≠ 1, пользуйся Sₙ = a₁(qⁿ − 1)/(q − 1). При q = 1 сумма равна n·a₁.',
      'В формуле суммы показатель равен n. В формуле последнего члена показатель равен n − 1.',
      'Для q = 2 сумма равна a₁(2ⁿ − 1).'
    ], v => {
      const n = v + 3;
      const a = v + 2;
      const power = 2 ** n;
      return question(`В геометрической прогрессии a₁ = ${a}, q = 2. Найди сумму первых ${n} членов.`,
        a * (power - 1), [a * power, a * power / 2, power - 1], [
          `Подставляем в формулу Sₙ = a₁(2ⁿ − 1): S(${n}) = ${a} · (2^${n} − 1).`,
          `Вычисляем 2^${n} = ${power}. Сумма степеней от 2⁰ до 2^${n - 1} равна ${power - 1}.`,
          `Остаётся умножить ${a} · ${power - 1} = ${a * (power - 1)}.`
        ]);
    }),
    lesson('Средний член арифметической прогрессии', 'medium', [
      'Если номер среднего члена равноудалён от двух других номеров, члены симметричны относительно него.',
      'Разность d прибавляется справа и вычитается слева одинаковое число раз.',
      'Сумма двух симметричных членов равна удвоенному среднему члену.'
    ], v => {
      const answer = 2 * v + 10;
      return question(`В арифметической прогрессии a₄ + a₁₀ = ${2 * answer}. Найди a₇.`,
        answer, [answer - 3, answer + 3, 2 * answer], [
          'Номер 7 находится ровно посередине между 4 и 10. Четвёртый член равен a₇ − 3d, десятый — a₇ + 3d.',
          'При сложении отклонения −3d и +3d сокращаются.',
          `Получаем 2a₇ = ${2 * answer}. Делим на 2 и находим a₇ = ${answer}.`
        ]);
    }),
    lesson('Сравнение двух последовательностей', 'medium', [
      'Подставь обе формулы в условие сравнения. Помни, что n — положительное целое.',
      'Собери члены с n в одной части и реши неравенство.',
      'Если просят первый номер, проверь границу и соседние целые.'
    ], v => question(`Даны aₙ = 4n + ${v} и bₙ = 2n + ${3 * v + 3}. При каком наименьшем натуральном n выполняется aₙ > bₙ?`,
      v + 2, [v, v + 1, v + 3], [
        `Составляем неравенство 4n + ${v} > 2n + ${3 * v + 3}.`,
        `Переносим члены: 2n > ${2 * v + 3}. После деления на 2 получаем n > ${v + 1},5.`,
        `Следующее целое справа — ${v + 2}. Для ${v + 1} условие ещё не выполняется.`
      ]))
  ];

  families.geometry = [
    lesson('Расстояние на координатной плоскости', 'easy', [
      'Найди разности одноимённых координат двух точек: Δx и Δy.',
      'Расстояние — гипотенуза прямоугольного треугольника с катетами |Δx| и |Δy|.',
      'Посчитай √(Δx² + Δy²) и вынеси полный квадрат из-под корня, если это возможно.'
    ], v => {
      const dx = v + 2;
      const dy = v + 3;
      return question(`Найди расстояние между точками P${pair(-v, 2)} и Q${pair(2, v + 5)}.`,
        root(dx * dx + dy * dy), [dx + dy, root(dx * dx + dy), dx * dx + dy * dy], [
          `Смещение вдоль оси x равно 2 − (${num(-v)}) = ${dx}. Вдоль оси y оно равно ${v + 5} − 2 = ${dy}.`,
          `По теореме Пифагора квадрат расстояния равен ${dx}² + ${dy}² = ${dx * dx + dy * dy}.`,
          `Берём положительный квадратный корень: ${root(dx * dx + dy * dy)}.`
        ]);
    }),
    lesson('Параллельная прямая через точку', 'medium', [
      'Вырази y из уравнения исходной прямой, чтобы увидеть наклон при x.',
      'У параллельной прямой тот же наклон m. Запиши y = mx + b.',
      'Подставь координаты заданной точки и найди b.'
    ], v => {
      const m = v + 2;
      const y = 3 * v + 7;
      const b = y - 2 * m;
      return question(`Какая прямая проходит через точку ${pair(2, y)} и параллельна прямой ${2 * m}x − 2y + 6 = 0?`,
        `y = ${m}x + ${b}`,
        [`y = ${m}x − ${b}`, `y = ${m}x + ${y}`, `y = −${m}x + ${y + 2 * m}`], [
          `Выражаем y из исходного уравнения: y = ${m}x + 3. Наклон равен ${m}.`,
          `Для параллельной прямой оставляем наклон, но вычисляем другой свободный член: ${y} = ${m} · 2 + b.`,
          `Получаем b = ${b}. Подстановка x = 2 в найденную формулу снова даёт y = ${y}.`
        ]);
    }),
    lesson('Радиус окружности по уравнению', 'medium', [
      'Сгруппируй члены с x и с y, затем дополни каждую группу до квадрата.',
      'Сравни с формой (x − a)² + (y − b)² = r².',
      'Правая часть даёт квадрат радиуса. Сам радиус равен положительному квадратному корню.'
    ], v => {
      const a = v + 1;
      const b = v + 3;
      const r = v + 5;
      const rhs = r * r - a * a - b * b;
      return question(`Окружность задана уравнением x² + y² − ${2 * a}x − ${2 * b}y = ${num(rhs)}. Чему равен её радиус?`,
        r, [r * r, b, r + 1], [
          `К x² − ${2 * a}x добавляем ${a * a}, к y² − ${2 * b}y — ${b * b}. Чтобы сохранить равенство, добавляем эти числа и справа.`,
          `Получаем (x − ${a})² + (y − ${b})² = (${num(rhs)}) + ${a * a} + ${b * b} = ${r * r}.`,
          `Справа стоит r², значит радиус равен √${r * r} = ${r}.`
        ]);
    }),
    lesson('Фокусы эллипса', 'hard', [
      'В стандартном уравнении эллипса больший знаменатель — a², меньший — b².',
      'Больший знаменатель определяет ось, на которой находятся фокусы.',
      'Для эллипса расстояние от центра до фокуса c = √(a² − b²). Координаты фокусов симметричны.'
    ], v => {
      const a = v + 5;
      const b = v + 2;
      const c2 = a * a - b * b;
      const focus = root(c2);
      return question(`Найди фокусы эллипса x²/${a * a} + y²/${b * b} = 1.`,
        `(±${focus}; 0)`, [`(0; ±${focus})`, `(±${root(a * a + b * b)}; 0)`, `(±${a}; 0)`], [
          `Знаменатель ${a * a} больше ${b * b} и стоит под x². Значит, большая ось эллипса лежит на оси x.`,
          `Считаем c² = ${a * a} − ${b * b} = ${c2}. Расстояние от центра до каждого фокуса равно ${focus}.`,
          'Оба фокуса лежат на оси x по разные стороны от центра, поэтому их ординаты равны нулю.'
        ]);
    }),
    lesson('Асимптоты гиперболы', 'hard', [
      'Чтобы найти направления асимптот гиперболы с центром в начале координат, замени правую часть стандартного уравнения на 0.',
      'Вырази y² через x². Извлечение корня даёт две прямые с противоположными наклонами.',
      'Проверь, какой знаменатель стоял под y², чтобы не перевернуть отношение полуосей.'
    ], v => {
      const a = v + 3;
      const b = v + 1;
      return question(`Какие прямые являются асимптотами гиперболы y²/${a * a} − x²/${b * b} = 1?`,
        `y = ±(${fraction(a, b)})x`, [`y = ±(${fraction(b, a)})x`, `y = ±${a}x`, 'y = ±x'], [
          `Приравниваем квадратичную часть к нулю: y²/${a * a} − x²/${b * b} = 0.`,
          `Отсюда y² = (${a * a}/${b * b})x². Это равенство выполняется на двух прямых через начало координат.`,
          `После извлечения квадратного корня наклоны равны ±${fraction(a, b)}.`
        ]);
    }),
    lesson('Фокус параболы', 'medium', [
      'Для параболы y² = 4px вершина находится в начале координат, а ось симметрии — ось x.',
      'Знак p показывает направление раскрытия. При p > 0 парабола раскрывается вправо.',
      'Фокус такой параболы имеет координаты (p; 0).'
    ], v => {
      const p = v + 1;
      return question(`Найди координаты фокуса параболы y² = ${4 * p}x.`,
        pair(p, 0), [pair(0, p), pair(-p, 0), pair(2 * p, 0)], [
          `Сравниваем с y² = 4px. Получаем 4p = ${4 * p}, то есть p = ${p}.`,
          `В уравнении в квадрате стоит y, поэтому ось параболы совпадает с осью x. Коэффициент p положителен, фокус лежит справа от вершины.`,
          `Отступаем от (0; 0) на ${p} по оси x.`
        ]);
    }),
    lesson('Расстояние в пространстве', 'medium', [
      'Найди разности x, y и z между точками.',
      'Сложи их квадраты. Это результат применения теоремы Пифагора в трёх координатах.',
      'Расстояние — положительный квадратный корень из суммы.'
    ], v => {
      const x = 2 * v + 1;
      const y = 3 * v - 2;
      const z = 6 * v + 3;
      return question(`Найди расстояние между P(1; −2; 3) и Q(${x}; ${y}; ${z}).`,
        7 * v, [5 * v, 9 * v, 11 * v], [
          `Разности координат равны ${2 * v}, ${3 * v} и ${6 * v}.`,
          `Квадрат расстояния равен (2 · ${v})² + (3 · ${v})² + (6 · ${v})² = (4 + 9 + 36) · ${v}².`,
          `Извлекаем корень из 49 · ${v}². Так как ${v} > 0, получаем ${7 * v}.`
        ]);
    }),
    lesson('Середина отрезка в пространстве', 'easy', [
      'Для середины отрезка усредни координаты концов по отдельности.',
      'Используй формулу M = ((x₁ + x₂)/2; (y₁ + y₂)/2; (z₁ + z₂)/2).',
      'Проверь, что в каждой координате сложены значения одной и той же оси.'
    ], v => {
      const ax = 1;
      const ay = 2;
      const az = 3;
      const bx = 1 + 2 * v;
      const by = 2 - 4 * v;
      const bz = 3 + 6 * v;
      const mx = 1 + v;
      const my = 2 - 2 * v;
      const mz = 3 + 3 * v;
      return question(`Найди координаты середины отрезка с концами A${point3(ax, ay, az)} и B${point3(bx, by, bz)}.`,
        point3(mx, my, mz), [point3(bx, by, bz), point3(bx - ax, by - ay, bz - az), point3(v, -2 * v, 3 * v)], [
          `Для x берём среднее координат концов: (${ax} + ${bx})/2 = ${mx}.`,
          `Для y и z считаем так же: (${ay} + (${num(by)}))/2 = ${my}, (${az} + ${bz})/2 = ${mz}.`,
          `Значит, середина имеет координаты ${point3(mx, my, mz)}.`
        ]);
    }),
    lesson('Расстояние от точки до плоскости xy', 'easy', [
      'Плоскость xy состоит из точек с координатой z = 0.',
      'Кратчайший путь до плоскости идёт перпендикулярно ей, поэтому координаты x и y не влияют на расстояние.',
      'Расстояние от P(x; y; z) до плоскости xy равно |z|.'
    ], v => {
      const x = v + 1;
      const y = 3 * v - 4;
      const z = 4 * v + 1;
      return question(`Найди расстояние от точки P${point3(x, y, z)} до плоскости xy.`,
        z, [Math.abs(x), Math.abs(y), z + 1], [
          'Плоскость xy задаётся условием z = 0, а перпендикуляр к ней направлен вдоль оси z.',
          `У точки P координата z равна ${z}. Поэтому расстояние равно |${z} − 0|.`,
          `Получаем ${z}. Координаты x и y здесь не нужны.`
        ]);
    }),
    lesson('Площадь поверхности параллелепипеда', 'hard', [
      'Если дан объём, найди недостающее ребро из V = abc.',
      'У прямоугольного параллелепипеда три пары одинаковых граней площадей ab, ac и bc.',
      'Чтобы найти полную площадь, сложи три площади и умножь на 2.'
    ], v => {
      const a = v + 2;
      const b = v + 4;
      const c = v + 5;
      const area = 2 * (a * b + a * c + b * c);
      return question(`Объём прямоугольного параллелепипеда равен ${a * b * c}, два его ребра равны ${a} и ${b}. Найди площадь полной поверхности.`,
        area, [area / 2, area - 2 * a * b, area + 2 * b * c], [
          `Делим объём на произведение двух рёбер: c = ${a * b * c}/(${a} · ${b}) = ${c}.`,
          `Площади трёх разных граней равны ${a * b}, ${a * c} и ${b * c}.`,
          `Каждая встречается дважды, значит S = 2 · (${a * b} + ${a * c} + ${b * c}) = ${area}.`
        ]);
    }),
    lesson('Объём прямоугольного параллелепипеда', 'easy', [
      'У прямоугольного параллелепипеда объём равен произведению трёх измерений: V = abc.',
      'Подставь длину, ширину и высоту в формулу.',
      'Проверь, что единицы объёма кубические, например см³ или м³.'
    ], v => {
      const a = v + 1;
      const b = v + 2;
      const c = v + 3;
      const volume = a * b * c;
      return question(`Прямоугольный параллелепипед имеет рёбра ${a}, ${b} и ${c}. Найди его объём.`,
        volume, [a + b + c, a * b + a * c + b * c, volume + 1], [
          `Для прямоугольного параллелепипеда используем V = a · b · c.`,
          `Подставляем размеры: V = ${a} · ${b} · ${c}.`,
          `Перемножаем: ${a} · ${b} · ${c} = ${volume}.`
        ]);
    }),
    lesson('Диагональ прямоугольного параллелепипеда', 'medium', [
      'Сначала найди квадрат диагонали основания по теореме Пифагора.',
      'Добавь квадрат третьего ребра: d² = a² + b² + c².',
      'Извлеки положительный квадратный корень, потому что длина не бывает отрицательной.'
    ], v => {
      const a = 3 * v;
      const b = 4 * v;
      const c = 12 * v;
      const diagonal = 13 * v;
      return question(`Найди пространственную диагональ прямоугольного параллелепипеда с рёбрами ${a}, ${b} и ${c}.`,
        diagonal, [12 * v, 5 * v, 15 * v], [
          `Для диагонали прямоугольного параллелепипеда складываем квадраты всех трёх рёбер: d² = a² + b² + c².`,
          `Подставляем: d² = (${a})² + (${b})² + (${c})² = (9 + 16 + 144) · ${v}² = 169 · ${v}².`,
          `Берём положительный корень: d = √(169 · ${v}²) = 13 · ${v} = ${diagonal}.`
        ]);
    }),
    lesson('Расстояние от точки до прямой', 'hard', [
      'Касательная образует прямой угол с радиусом, проведённым в точку касания.',
      'Для прямой Ax + By + C = 0 и точки (x₀; y₀) расстояние равно |Ax₀ + By₀ + C|/√(A² + B²).',
      'Подставляй координаты центра в числитель и бери модуль всей суммы.'
    ], v => {
      const x = v + 2;
      const y = v + 4;
      const r = v + 3;
      const c = -5 * r - 3 * x - 4 * y;
      return question(`Окружность с центром ${pair(x, y)} касается прямой 3x + 4y − ${-c} = 0. Найди радиус.`,
        r, [r * 5, r - 1, r + 2], [
          `Радиус в точке касания перпендикулярен прямой, поэтому нужен кратчайший отрезок от центра ${pair(x, y)} до прямой.`,
          `По формуле расстояния числитель равен |3 · ${x} + 4 · ${y} − ${-c}| = ${5 * r}, знаменатель равен √(3² + 4²) = 5.`,
          `Делим: ${5 * r}/5 = ${r}.`
        ]);
    }),
    lesson('Точки пересечения прямой и параболы', 'hard', [
      'В общей точке обе формулы дают один и тот же y. Приравняй правые части.',
      'Реши квадратное уравнение для x.',
      'Если спрашивают ординату, подставь выбранный корень в уравнение прямой или параболы.'
    ], v => {
      const x1 = v + 1;
      const x2 = v + 4;
      const m = 2;
      const b = v + 3;
      const coefficient = x1 + x2 - m;
      const c = x1 * x2 + b;
      const y = m * x2 + b;
      return question(`Парабола y = x² − ${coefficient}x + ${c} пересекает прямую y = 2x + ${b}. Найди ординату точки с большей абсциссой.`,
        y, [m * x1 + b, x2, y + b], [
          `Приравниваем y и переносим всё влево: x² − ${coefficient + m}x + ${c - b} = 0.`,
          `Квадратный трёхчлен раскладывается в (x − ${x1})(x − ${x2}). Больший корень — x = ${x2}.`,
          `Подставляем этот x в прямую: y = 2 · ${x2} + ${b} = ${y}.`
        ]);
    })
  ];

  families.algebra = [
    lesson('Линейная система', 'medium', [
      'Посмотри, можно ли сложить или вычесть уравнения, чтобы исключить одну переменную.',
      'Найди первую неизвестную, подставь её обратно и найди вторую.',
      'Проверь оба уравнения перед вычислением суммы или разности корней.'
    ], v => {
      const x = v + 1;
      const y = 2 * v + 3;
      const a = v + 2;
      const first = a * x + y;
      const second = x - y;
      return question(`Реши систему ${a}x + y = ${first}, x − y = ${num(second)}. Чему равно x + y?`,
        x + y, [x, y, x + y + 1], [
          `Сложим уравнения, чтобы y сократился. Получаем ${a + 1}x = ${first} + (${num(second)}) = ${first + second}.`,
          `Отсюда x = ${x}. Из второго уравнения y = ${x} − (${num(second)}) = ${y}.`,
          `Подстановка в первое даёт ${a} · ${x} + ${y} = ${first}. Сумма равна ${x + y}.`
        ]);
    }),
    lesson('Теорема Виета и квадраты корней', 'medium', [
      'В уравнении x² + bx + c = 0 сумма корней равна −b, произведение равно c.',
      'Чтобы получить сумму квадратов, раскрой (x₁ + x₂)² и вычти 2x₁x₂.',
      'Перепроверь знак линейного коэффициента в исходном уравнении.'
    ], v => {
      const r = v + 1;
      const s = 2 * v + 3;
      const sum = r + s;
      const product = r * s;
      return question(`Найди сумму квадратов корней уравнения x² − ${sum}x + ${product} = 0.`,
        r * r + s * s, [sum * sum, sum * sum + 2 * product, 2 * product], [
          `По теореме Виета x₁ + x₂ = ${sum}, x₁x₂ = ${product}. Корни действительны, например, их можно найти разложением на (x − ${r})(x − ${s}).`,
          'Используем тождество x₁² + x₂² = (x₁ + x₂)² − 2x₁x₂.',
          `Подставляем: ${sum * sum} − ${2 * product} = ${r * r + s * s}.`
        ]);
    }),
    lesson('Корни рационального уравнения', 'hard', [
      'Сначала выпиши запрещённые значения x, при которых знаменатель равен нулю.',
      'Если дробь равна нулю, то числитель должен равняться нулю.',
      'Из корней числителя оставь только те, которые удовлетворяют ОДЗ.'
    ], v => {
      const a = v + 1;
      const b = 2 * v + 3;
      return question(`Найди множество корней уравнения (x² − ${a + b}x + ${a * b})/(x − ${a}) = 0.`,
        `{${b}}`, [`{${a}}`, `{${a}; ${b}}`, '∅'], [
          `Знаменатель запрещает x = ${a}.`,
          `Числитель равен (x − ${a})(x − ${b}). Его нули — ${a} и ${b}.`,
          `Первый ноль запрещён, а при x = ${b} знаменатель равен ${b - a} ≠ 0, поэтому дробь равна нулю.`
        ]);
    }),
    lesson('Сумма логарифмов в уравнении', 'hard', [
      'Запиши, где оба аргумента логарифмов строго положительны.',
      'Объедини сумму по правилу logₐu + logₐv = logₐ(uv) на этой области.',
      'Перейди к показательному равенству, реши уравнение и отфильтруй корни по ОДЗ.'
    ], v => {
      const a = v + 1;
      const b = a + 3;
      return question(`Реши уравнение log₂(x − ${a}) + log₂(x − ${b}) = 2.`,
        a + 4, [a - 1, b, a + 5], [
          `Оба аргумента положительны только при x > ${b}.`,
          `Получаем (x − ${a})(x − ${b}) = 2² = 4. Обозначим t = x − ${a}; тогда t(t − 3) = 4.`,
          `Раскладываем t² − 3t − 4 = (t − 4)(t + 1). Для t = 4 выходит x = ${a + 4}, а для t = −1 выходит x = ${a - 1}, что противоречит ОДЗ.`
        ]);
    }),
    lesson('Сумма корней уравнения с модулем', 'medium', [
      'Если справа c > 0, уравнение |A| = c распадается на два уравнения: A = c и A = −c.',
      'Найди корень каждого уравнения, сохраняя знаки и деля все числители на один коэффициент.',
      'При сложении корней противоположные слагаемые от модуля сократятся.'
    ], v => {
      const a = v + 2;
      const c = 2 * a + 1;
      return question(`Чему равна сумма корней уравнения |3x − ${a}| = ${c}?`,
        fraction(2 * a, 3), [fraction(a, 3), a + c, fraction(a + c, 3)], [
          `Модуль равен ${c}, если 3x − ${a} равно ${c} или −${c}.`,
          `Из двух случаев получаем x₁ = (${a} + ${c})/3 и x₂ = (${a} − ${c})/3.`,
          `Складываем. Члены +${c} и −${c} сокращаются. Получаем 2 · ${a}/3 = ${fraction(2 * a, 3)}.`
        ]);
    }),
    lesson('Умножение комплексных чисел', 'medium', [
      'Раскрой произведение скобок как с обычными двучленами.',
      'Замени i² на −1. Слагаемые с i² перейдут в действительную часть.',
      'Сложи отдельно действительные слагаемые и коэффициенты при i.'
    ], v => {
      const a = v + 1;
      const imaginary = 6 - a;
      return question(`Вычисли (${a} + 2i)(3 − i).`,
        complex(3 * a + 2, imaginary),
        [complex(3 * a - 2, imaginary), complex(3 * a + 2, 6 + a), complex(3 * a, imaginary)], [
          `Раскрываем скобки: ${3 * a} − ${a}i + 6i − 2i².`,
          `Так как i² = −1, последнее слагаемое становится +2. Действительная часть равна ${3 * a + 2}.`,
          `Коэффициент при i равен 6 − ${a} = ${num(imaginary)}. Соединяем части.`
        ]);
    }),
    lesson('Деление комплексных чисел', 'hard', [
      'Умножь числитель и знаменатель на число, комплексно сопряжённое знаменателю.',
      'Произведение (a + bi)(a − bi) = a² + b² — действительное число.',
      'Разверни числитель и подели на действительный знаменатель обе его части.'
    ], v => {
      const a = v + 1;
      const b = v + 3;
      const imaginary = (a + b) / 2;
      return question(`Вычисли (${a} + ${b}i)/(1 − i).`,
        complex(-1, imaginary), [complex(1, imaginary), complex(-1, -imaginary), complex(-2, a + b)], [
          'Умножаем обе части дроби на 1 + i. Знаменатель становится (1 − i)(1 + i) = 2.',
          `В числителе после раскрытия скобок получается (${a} − ${b}) + (${a} + ${b})i = −2 + ${a + b}i.`,
          `Делим обе части на 2: действительная часть −1, мнимая часть ${imaginary}.`
        ]);
    }),
    lesson('Модуль комплексного числа', 'easy', [
      'У числа z = a + bi действительная часть a задаёт горизонтальную координату, мнимая часть b — вертикальную.',
      'Модуль — расстояние от начала координат: |z| = √(a² + b²).',
      'Минус перед мнимой частью исчезает при возведении в квадрат.'
    ], v => {
      const m = v + 1;
      return question(`Найди модуль комплексного числа z = ${3 * m} − ${4 * m}i.`,
        5 * m, [m, 7 * m, 25 * m * m], [
          `Действительная часть равна ${3 * m}, мнимая равна −${4 * m}. Возводим обе части в квадрат.`,
          `Сумма квадратов равна (9 + 16) · ${m}² = 25 · ${m}².`,
          `Берём положительный корень, потому что модуль — длина. Получается 5 · ${m} = ${5 * m}.`
        ]);
    }),
    lesson('Перпендикулярные векторы', 'medium', [
      'У двух ненулевых перпендикулярных векторов скалярное произведение равно 0.',
      'Скалярное произведение на плоскости равно сумме произведений одноимённых координат.',
      'Приравняй его к нулю и найди неизвестную координату.'
    ], v => {
      const a = v + 2;
      return question(`Векторы u = (${a}; 2) и v = (4; t) перпендикулярны. Найди t.`,
        -2 * a, [2 * a, -4 * a, -a], [
          `Скалярное произведение равно ${a} · 4 + 2t = ${4 * a} + 2t.`,
          `Так как векторы перпендикулярны, приравниваем результат к нулю. Получаем 2t = −${4 * a}.`,
          `Делим на 2: t = −${2 * a}. При подстановке два слагаемых взаимно уничтожаются.`
        ]);
    }),
    lesson('Линейная комбинация векторов', 'medium', [
      'При умножении вектора на число умножь каждую его координату.',
      'Вычитай векторы по координатам: горизонтальную из горизонтальной, вертикальную из вертикальной.',
      'Квадрат длины — сумма квадратов новых координат.'
    ], v => {
      const a = v + 1;
      const b = v + 2;
      const x = a - 4;
      const y = b + 2;
      const square = x * x + y * y;
      return question(`Даны u = (${a}; ${b}) и v = (2; −1). Найди квадрат длины вектора u − 2v.`,
        square, [x * x + b * b, square + 4, square + 2 * y], [
          'Умножим v на 2. Получаем (4; −2).',
          `Вычитаем по координатам: u − 2v = (${a} − 4; ${b} − (−2)) = ${pair(x, y)}.`,
          `Квадрат длины равен (${num(x)})² + ${y}² = ${square}.`
        ]);
    }),
    lesson('Скалярное произведение в пространстве', 'hard', [
      'Умножь координаты векторов с одинаковыми индексами.',
      'Сложи три произведения: a · b = a₁b₁ + a₂b₂ + a₃b₃.',
      'Следи за знаками, особенно если одна из координат отрицательная.'
    ], v => {
      const ax = v + 1;
      const ay = 2;
      const az = -1;
      const bx = 3;
      const by = v - 2;
      const bz = 4;
      const dot = 5 * v - 5;
      return question(`Даны векторы a = ${point3(ax, ay, az)} и b = ${point3(bx, by, bz)}. Найди их скалярное произведение.`,
        dot, [5 * v - 1, 3 * v - 5, 5 * v + 5], [
          `Перемножаем соответствующие координаты: a · b = (${ax}) · ${bx} + ${ay} · (${num(by)}) + (${az}) · ${bz}.`,
          `Считаем слагаемые: ${3 * (v + 1)} + (${num(2 * by)}) − 4 = ${dot}.`,
          `Итак, скалярное произведение векторов равно ${dot}.`
        ]);
    })
  ];

  families.probability = [
    lesson('Два выбора без возвращения', 'medium', [
      'На первом шаге раздели число благоприятных объектов на общее число объектов.',
      'Если первый выбор удался и объект не вернули, уменьши обе величины на 1.',
      'Умножь вероятность первого успеха на вероятность второго при первом успехе.'
    ], v => {
      const a = v + 2;
      const b = 2 * v + 3;
      const total = a + b;
      const answer = fraction(a * (a - 1), total * (total - 1));
      return question(`В коробке ${a} красных и ${b} синих шаров. Наугад выбирают два шара без возвращения. Какова вероятность выбрать два красных?`,
        answer, [fraction(a * a, total * total), fraction(a, total), fraction(a * (a - 1), total * total)], [
          `Первый шар красный с вероятностью ${a}/${total}.`,
          `Если он красный, осталось ${a - 1} красных из ${total - 1} шаров. Вероятность второго красного при этом условии равна ${a - 1}/${total - 1}.`,
          `Перемножаем две вероятности и сокращаем дробь: ${answer}.`
        ]);
    }),
    lesson('Сумма на двух кубиках', 'medium', [
      'У двух независимых стандартных кубиков 36 равновозможных упорядоченных пар.',
      'Для суммы s перечисляй возможные результаты первого кубика a. Второй результат обязан быть s − a и лежать от 1 до 6.',
      'Раздели число подходящих пар на 36. Пары (a; b) и (b; a) разные, если a ≠ b.'
    ], v => {
      const sum = v + 2;
      const low = Math.max(1, sum - 6);
      const high = Math.min(6, sum - 1);
      const count = high - low + 1;
      return question(`Бросают два честных независимых кубика. Какова вероятность, что сумма выпавших очков равна ${sum}?`,
        fraction(count, 36), [fraction(count + 1, 36), fraction(count + 2, 36), fraction(count, 21)], [
          'Для первого кубика есть 6 исходов и для второго тоже 6. Получаем 6 · 6 = 36 упорядоченных пар.',
          `Если первый результат a, второй равен ${sum} − a. Оба значения должны быть от 1 до 6, поэтому ${low} ≤ a ≤ ${high}.`,
          `Подходящих первых результатов ${high} − ${low} + 1 = ${count}. Для каждого второго результата есть ровно один вариант, значит вероятность равна ${fraction(count, 36)}.`
        ]);
    }),
    lesson('Хотя бы один успех', 'medium', [
      'Противоположное событие к «хотя бы один успех» — «ни одного успеха».',
      'Для независимых попыток перемножь вероятности неудачи.',
      'Вычти вероятность всех неудач из 1.'
    ], v => {
      const missed = v + 1;
      const d = 13;
      const missCubed = missed ** 3;
      const total = d ** 3;
      return question(`Вероятность неудачи в одной попытке равна ${fraction(missed, d)}. Какова вероятность хотя бы одного успеха в трёх независимых попытках?`,
        fraction(total - missCubed, total),
        [fraction(missCubed, total), fraction(d * d - missed * missed, d * d), fraction(d - missed, d)], [
          'Искомое событие не происходит только тогда, когда неудачными оказались все три попытки.',
          `Попытки независимы, поэтому вероятность трёх неудач равна (${missed}/${d})³ = ${missCubed}/${total}.`,
          `Вычитаем из 1. Получаем ${fraction(total - missCubed, total)}.`
        ]);
    }),
    lesson('Ровно один успех в двух попытках', 'medium', [
      'Раздели событие на два несовместных порядка: успех затем неудача, и неудача затем успех.',
      'Для каждого порядка перемножь p и 1 − p, если попытки независимы.',
      'Сложи вероятности порядков. Если вероятность успеха в каждой попытке одна и та же, выходит 2p(1 − p).'
    ], v => {
      const denominator = 23;
      const q = denominator - v;
      const square = denominator ** 2;
      const a = v * q;
      return question(`В каждой из двух независимых попыток вероятность успеха равна ${v}/${denominator}. Какова вероятность ровно одного успеха?`,
        fraction(2 * a, square), [fraction(a, square), fraction(v * v, square), fraction(square - q * q, square)], [
          `Вероятность неудачи в одной попытке равна ${q}/${denominator}.`,
          `Подходят два несовместных исхода: сначала успех, потом неудача, и наоборот. Вероятность каждого равна (${v}/${denominator}) · (${q}/${denominator}).`,
          `Складываем эти равные вероятности. Получаем ${fraction(2 * a, square)}.`
        ]);
    }),
    lesson('Вероятность объединения событий', 'easy', [
      'Событие A ∪ B означает, что происходит хотя бы одно из A и B.',
      'Для любых двух событий P(A ∪ B) = P(A) + P(B) − P(A ∩ B).',
      'Вычти пересечение ровно один раз и проверь, что ответ лежит в [0; 1].'
    ], v => {
      const a = v + 5;
      const b = v + 8;
      const intersect = v;
      const d = 40;
      return question(`Даны P(A) = ${fraction(a, d)}, P(B) = ${fraction(b, d)} и P(A ∩ B) = ${fraction(intersect, d)}. Найди P(A ∪ B).`,
        fraction(a + b - intersect, d), [fraction(a + b, d), fraction(a + b + intersect, d), fraction(b - a, d)], [
          `При сложении P(A) и P(B) общая часть попадает в сумму дважды. Поэтому вычитаем P(A ∩ B).`,
          `Берём общий знаменатель ${d}: P(A ∪ B) = (${a} + ${b} − ${intersect})/${d}.`,
          `Считаем: ${a + b - intersect}/${d} = ${fraction(a + b - intersect, d)}.`
        ]);
    }),
    lesson('Условная вероятность', 'medium', [
      'Запись P(A | B) означает вероятность A при условии, что B уже произошло.',
      'Оставь только исходы из B. Успех внутри этого набора — пересечение A ∩ B.',
      'Используй P(A | B) = P(A ∩ B)/P(B). Проверь, что знаменатель соответствует событию после черты.'
    ], v => {
      const a = v + 12;
      const b = v + 8;
      const both = v + 1;
      const d = 30;
      return question(`Даны P(A) = ${fraction(a, d)}, P(B) = ${fraction(b, d)}, P(A ∩ B) = ${fraction(both, d)}. Найди P(A | B).`,
        fraction(both, b), [fraction(both, a), fraction(both, d), fraction(b, d)], [
          'Условие «B произошло» ограничивает все рассматриваемые исходы событием B. Среди них подходят только исходы из A ∩ B.',
          `Вычисляем P(A | B) = (${both}/${d}) / (${b}/${d}).`,
          `После сокращения общего знаменателя остаётся ${fraction(both, b)}.`
        ]);
    }),
    lesson('Среднее по таблице частот', 'easy', [
      'Умножь каждое значение на то, сколько раз оно встретилось.',
      'Сложи произведения. Так получится сумма всех наблюдений с учётом повторов.',
      'Раздели на сумму частот. У среднего должна соблюдаться граница между минимумом и максимумом.'
    ], v => {
      const a = v + 2;
      const b = v + 5;
      const c = v + 9;
      const count = v + 1;
      const sum = 2 * a + 3 * b + count * c;
      const n = count + 5;
      return question(`Частоты значений ${a}, ${b} и ${c} равны соответственно 2, 3 и ${count}. Чему равно среднее арифметическое?`,
        fraction(sum, n), [fraction(a + b + c, 3), b, c], [
          `В сумму наблюдений каждое число входит со своей частотой. Считаем 2 · ${a} + 3 · ${b} + ${count} · ${c} = ${sum}.`,
          `Всего наблюдений 2 + 3 + ${count} = ${n}.`,
          `Делим сумму данных на их число: ${sum}/${n} = ${fraction(sum, n)}.`
        ]);
    }),
    lesson('Дисперсия набора данных', 'medium', [
      'Найди среднее x̄. Затем вычти его из каждого наблюдения.',
      'Возведи каждое отклонение в квадрат и сложи квадраты.',
      'Раздели на n, если в задаче дано определение дисперсии с делением на число наблюдений.'
    ], v => {
      const step = v + 1;
      const mean = 2 * v + 5;
      const squared = step * step;
      return question(`Найди дисперсию трёх чисел ${mean - step}, ${mean}, ${mean + step}, если сумма квадратов отклонений делится на 3.`,
        fraction(2 * squared, 3), [squared, 2 * squared, fraction(squared, 3)], [
          `Два крайних числа отстоят от среднего числа ${mean} на одинаковое расстояние. Среднее арифметическое равно ${mean}.`,
          `Отклонения от среднего равны −${step}, 0 и ${step}. Сумма квадратов равна ${squared} + 0 + ${squared} = ${2 * squared}.`,
          `Делим на 3 по условию: D = ${fraction(2 * squared, 3)}.`
        ]);
    }),
    lesson('Симметрия нормального распределения', 'hard', [
      'Колокол нормального распределения симметричен относительно среднего μ.',
      'Хвосты слева от μ − t и справа от μ + t имеют одинаковую вероятность.',
      'Центральная часть равна единице минус сумма вероятностей двух хвостов.'
    ], v => {
      const mean = 40 + 2 * v;
      const offset = v + 2;
      const tail = v + 2;
      return question(`X имеет нормальное распределение со средним ${mean}. Известно, что P(X < ${mean - offset}) = ${tail}%. Найди P(${mean - offset} ≤ X ≤ ${mean + offset}).`,
        `${100 - 2 * tail}%`, [`${100 - tail}%`, `${2 * tail}%`, `${tail}%`], [
          `Точки ${mean - offset} и ${mean + offset} отстоят от среднего ${mean} на ${offset} в разные стороны.`,
          `По симметрии оба внешних хвоста имеют вероятность ${tail}%. Их общая вероятность равна ${2 * tail}%.`,
          `Оставшаяся вероятность между границами составляет 100% − ${2 * tail}% = ${100 - 2 * tail}%.`
        ]);
    }),
    lesson('Стандартизация нормального распределения', 'hard', [
      'Из значения X вычти среднее μ и раздели на стандартное отклонение σ: Z = (X − μ)/σ.',
      'Если дана дисперсия σ², сначала извлеки из неё квадратный корень.',
      'Преобразуй границу события по той же формуле. Знак неравенства сохраняется, поскольку σ > 0.'
    ], v => {
      const mean = 30 + 2 * v;
      const sigma = v + 2;
      const z = v % 3 + 1;
      const value = mean + sigma * z;
      return question(`X имеет нормальное распределение со средним ${mean} и дисперсией ${sigma * sigma}. Как выразить P(X > ${value}) через стандартную нормальную величину Z?`,
        `P(Z > ${z})`, [`P(Z > −${z})`, `P(Z < ${z})`, `P(Z > ${fraction(z, sigma)})`], [
          `Стандартное отклонение равно √${sigma * sigma} = ${sigma}. Из границы ${value} вычитаем среднее ${mean}.`,
          `Стандартизируем границу: (${value} − ${mean})/${sigma} = ${z}.`,
          `Делим на положительное ${sigma}, поэтому остаётся знак «больше». Событие становится Z > ${z}.`
        ]);
    })
  ];

  families.additional = [
    lesson('Количество элементов объединения', 'easy', [
      'Для конечных множеств используй |A ∪ B| = |A| + |B| − |A ∩ B|.',
      'Сложи размеры A и B, затем один раз вычти элементы, общие для обоих множеств.',
      'Проверь границы: объединение не меньше каждого множества и не больше их суммы.'
    ], v => {
      const a = v + 3;
      const b = v + 5;
      const common = v + 1;
      const union = a + b - common;
      return question(`Для конечных множеств A и B известно, что |A| = ${a}, |B| = ${b}, |A ∩ B| = ${common}. Найди |A ∪ B|.`,
        union, [a + b, union - 2, a], [
          `Используем формулу включений и исключений: |A ∪ B| = |A| + |B| − |A ∩ B|.`,
          `Подставляем числа: ${a} + ${b} − ${common} = ${union}.`,
          `Общие ${common} элементов вычитаются один раз, поэтому |A ∪ B| = ${union}.`
        ]);
    }),
    lesson('Минимальное целое решение показательного неравенства', 'medium', [
      'Сначала проверь основание степени: при основании больше 1 функция возрастает.',
      'При одинаковом основании больше 1 сравни показатели.',
      'Реши полученное линейное неравенство и выбери наименьшее целое число, удовлетворяющее ему.'
    ], v => {
      const least = v + 2;
      const inequality = `3^(x − ${v}) ≥ 9`;
      return question(`Найди наименьшее целое x, удовлетворяющее неравенству ${inequality}.`,
        least, [least - 1, least + 1, least + 2], [
          'Основание 3 больше 1, поэтому при сравнении степеней знак неравенства сохраняется.',
          `Так как 9 = 3², получаем x − ${v} ≥ 2, то есть x ≥ ${least}.`,
          `Наименьшее целое число, которое подходит, — ${least}.`
        ]);
    }),
    lesson('Составная функция по формулам', 'easy', [
      'В выражении f(g(3)) сначала вычисли значение внутренней функции g(3).',
      'Подставь результат вместо x во внешнюю функцию f(x).',
      'Не меняй порядок: сначала внутренняя функция, затем внешняя.'
    ], v => {
      const answer = v + 5;
      return question(`Для функций f(x) = x + ${v} и g(x) = 2x − 1 найди f(g(3)).`,
        answer, [v + 4, v + 6, 2 * v + 7], [
          'Сначала вычисляем внутреннюю функцию: g(3) = 2 · 3 − 1 = 5.',
          `Теперь подставляем 5 во внешнюю функцию: f(5) = 5 + ${v}.`,
          `Следовательно, f(g(3)) = ${answer}.`
        ]);
    }),
    lesson('Производная многочлена в точке', 'easy', [
      'Применяй правило степени: (xⁿ)′ = n·xⁿ⁻¹; производная постоянного числа равна 0.',
      'Дифференцируй каждое слагаемое отдельно и сохрани знаки и множители.',
      'Подставь указанное значение x только после нахождения производной.'
    ], v => {
      const answer = 12 - 3 * v;
      return question(`Найди производную функции f(x) = x³ − ${3 * v}x + 2 в точке x = 2.`,
        answer, [12 + 3 * v, answer + 1, 3 * v - 10], [
          `Производная x³ равна 3x², производная −${3 * v}x равна −${3 * v}, а производная 2 равна 0.`,
          `Получаем f′(x) = 3x² − ${3 * v}.`,
          `Подставляем x = 2: f′(2) = 3 · 2² − ${3 * v} = ${num(answer)}.`
        ]);
    }),
    lesson('Производная степенной функции как функция', 'medium', [
      'Для положительных x степенную функцию xʳ можно дифференцировать по правилу (xʳ)′ = r·xʳ⁻¹.',
      'Если показатель r — дробь, сначала умножь функцию на эту дробь, затем уменьши показатель на 1.',
      'Вычти 1 из показателя как дробь: p/q − 1 = (p − q)/q. Условие x > 0 исключает неоднозначность дробных степеней.'
    ], v => {
      const powers = [[2, 3], [3, 5], [4, 5], [2, 5], [3, 7], [4, 7], [5, 7], [2, 9], [4, 9], [5, 9]];
      const [numerator, denominator] = powers[v - 1];
      const exponent = fraction(numerator, denominator);
      const derivativeExponent = fraction(numerator - denominator, denominator);
      const derivative = `(${exponent}) · x^(${derivativeExponent})`;
      const inputFunction = `y = x^(${exponent})`;
      return question(`Найди производную функции ${inputFunction} при x > 0.`,
        derivative, [
          `(${exponent}) · x^(${exponent})`,
          `(${derivativeExponent}) · x^(${exponent})`,
          `(−${exponent}) · x^(${derivativeExponent})`
        ], [
          `Записываем показатель r = ${numerator}/${denominator}. Для x > 0 применяем правило (xʳ)′ = r·xʳ⁻¹.`,
          `Коэффициент производной равен ${exponent}, а новый показатель: ${numerator}/${denominator} − 1 = (${numerator} − ${denominator})/${denominator} = ${derivativeExponent}.`,
          `Следовательно, y′ = ${derivative}.`
        ]);
    }),
    lesson('Тригонометрическое тождество с дополнительным углом', 'easy', [
      'Вспомни тождество sin(π/2 − θ) = cos θ.',
      'Подставь данное значение cos θ без вычисления самого угла.',
      'Следи за тем, что аргумент именно π/2 − θ, а не π/2 + θ.'
    ], v => {
      const answer = fraction(v, 13);
      return question(`Если cos θ = ${answer}, вычисли sin(π/2 − θ).`,
        answer, ['1', fraction(-v, 13), fraction(v, 12)], [
          'Используем формулу приведения: sin(π/2 − θ) = cos θ.',
          `По условию cos θ = ${answer}.`,
          `Значит, sin(π/2 − θ) = ${answer}.`
        ]);
    }),
    lesson('Пятый член арифметической прогрессии', 'easy', [
      'Для арифметической прогрессии aₙ = a₁ + (n − 1)d.',
      'Для пятого члена прибавь к первому члену четыре разности d.',
      'Подставь значения и проверь, что шаг между соседними членами равен d.'
    ], v => {
      const answer = v + 12;
      return question(`В арифметической прогрессии a₁ = ${v} и d = 3. Найди a₅.`,
        answer, [v + 9, v + 15, 3 * v + 12], [
          'Используем формулу aₙ = a₁ + (n − 1)d.',
          `Для n = 5 получаем a₅ = ${v} + (5 − 1) · 3 = ${v} + 12.`,
          `Следовательно, a₅ = ${answer}.`
        ]);
    }),
    lesson('Расстояние от точки до плоскости yz', 'easy', [
      'Плоскость yz состоит из точек с координатой x = 0.',
      'Перпендикулярное расстояние от P(x; y; z) до плоскости yz равно |x|.',
      'Координаты y и z не влияют на расстояние до этой плоскости.'
    ], v => {
      return question(`Найди расстояние от точки P(${v}; −2; 3) до плоскости yz.`,
        v, [v + 1, v + 3, 3 * v], [
          'Плоскость yz задаётся условием x = 0.',
          `У точки P первая координата равна ${v}, поэтому расстояние равно |${v} − 0|.`,
          `Получаем расстояние ${v}.`
        ]);
    }),
    lesson('Действительная часть сопряжённого числа', 'easy', [
      'Сопряжённое к a + bi комплексное число равно a − bi.',
      'При сопряжении знак мнимой части меняется, действительная часть остаётся той же.',
      'Отдельно выпиши коэффициент при 1, а не при i.'
    ], v => {
      return question(`Если z = ${v} + 2i, чему равна действительная часть z̄?`,
        v, [-v, 0, v + 2], [
          `Сопряжённое число к z = ${v} + 2i равно z̄ = ${v} − 2i.`,
          `Действительная часть — это слагаемое без i.`,
          `Следовательно, Re(z̄) = ${v}.`
        ]);
    }),
    lesson('Длина вектора по координатам', 'easy', [
      'Для вектора (a; b) длина равна √(a² + b²).',
      'Если обе координаты имеют общий положительный множитель, вынеси его за знак корня.',
      'Проверь, что под корнем получилось 1² + 3² = 10.'
    ], v => {
      const answer = v === 1 ? '√10' : `${v}√10`;
      const first = v === 1 ? '3' : `${3 * v}`;
      const second = v === 1 ? '√5' : `${v}√5`;
      const third = v === 1 ? '√13' : `${v}√13`;
      return question(`Найди длину вектора a = (${v}; ${3 * v}).`,
        answer, [first, second, third], [
          `Используем формулу длины: |a| = √(x² + y²) = √(${v}² + (${3 * v})²).`,
          `Выносим ${v}²: |a| = √(${v}² · (1 + 9)) = ${answer}.`,
          `Длина вектора равна ${answer}.`
        ]);
    }),
    lesson('Объём цилиндра', 'easy', [
      'Объём цилиндра равен площади круглого основания, умноженной на высоту: V = πr²h.',
      'Сначала возведи радиус в квадрат, затем умножь на высоту и на π.',
      'Ответ объёма должен содержать кубические единицы, если единицы измерения заданы.'
    ], v => {
      const height = v + 1;
      const answer = `${4 * height}π`;
      return question(`Цилиндр имеет радиус 2 и высоту ${height}. Найди объём.`,
        answer, [`${2 * height + 1}π`, `${4 * v}π`, `${4 * (height + 1)}π`], [
          'Используем формулу V = πr²h.',
          `Подставляем r = 2 и h = ${height}: V = π · 2² · ${height} = ${answer}.`,
          `Итак, объём равен ${answer}.`
        ]);
    }),
    lesson('Уравнение окружности по центру и радиусу', 'easy', [
      'Окружность с центром (h; k) и радиусом r задаётся формулой (x − h)² + (y − k)² = r².',
      'Подставь координаты центра со знаками и возведи радиус в квадрат.',
      'Проверь знак внутри скобок: он противоположен соответствующей координате центра.'
    ], v => {
      const answer = `(x − ${v})² + (y − 2)² = 9`;
      return question(`Окружность имеет центр (${v}; 2) и радиус 3. Запиши её уравнение.`,
        answer, [`(x + ${v})² + (y − 2)² = 9`, `(x − ${v})² + (y − 2)² = 3`, `(x − ${v})² + (y + 2)² = 9`], [
          'Формула окружности с центром (h; k): (x − h)² + (y − k)² = r².',
          `Подставляем центр (${v}; 2) и радиус 3: (x − ${v})² + (y − 2)² = 3².`,
          `Так как 3² = 9, уравнение равно ${answer}.`
        ]);
    }),
    lesson('Больший корень квадратного уравнения', 'easy', [
      'Если произведение двух выражений равно нулю, хотя бы одно из них равно нулю.',
      'Приравняй каждый множитель к нулю и найди оба корня.',
      'Сравни корни; в этой задаче v ≥ 1, поэтому v + 1 больше 1.'
    ], v => {
      const answer = v + 1;
      const equation = `(x − 1)(x − ${answer}) = 0`;
      return question(`Найди больший корень уравнения ${equation}.`,
        answer, [v + 2, v + 3, 0], [
          'Приравниваем каждый множитель к нулю.',
          `Из x − 1 = 0 получаем x = 1; из x − ${answer} = 0 получаем x = ${answer}.`,
          `Так как ${answer} > 1, больший корень равен ${answer}.`
        ]);
    }),
    lesson('Медиана набора данных', 'easy', [
      'Сначала расположи значения по возрастанию.',
      'Для нечётного числа наблюдений медиана — значение в середине упорядоченного списка.',
      'Здесь пять значений, поэтому медиана — третье число.'
    ], v => {
      const values = [v, v + 2, v + 5, v + 9, v + 12];
      const answer = v + 5;
      return question(`Набор данных состоит из чисел ${values.join(', ')}. Найди медиану.`,
        answer, [v + 2, v + 9, v + 7], [
          `Значения уже записаны по возрастанию: ${values.join(', ')}.`,
          'В списке из пяти чисел медиана стоит на третьем месте.',
          `Третье число равно ${answer}, значит медиана равна ${answer}.`
        ]);
    })
  ];

  const topicLookup = new Map(modules.flatMap(module =>
    module.groups.map(group => [group.id, { ...group, module: module.id }])
  ));
  const generatedQuestions = Object.entries(families).flatMap(([sourceGroup, lessons]) =>
    lessons.flatMap((family, index) => Array.from({ length: 10 }, (_, variant) => {
      const topicId = topicByLesson[family.title];
      const topic = topicLookup.get(topicId);
      if (!topic) throw new Error('Не найдена тема для задания: ' + family.title);
      const generated = family.build(variant + 1);
      const translate = promptInEnglish[family.title];
      if (!translate) throw new Error('Не найден перевод условия: ' + family.title);
      return {
        ...generated,
        difficulty: family.difficulty,
        promptRu: generated.prompt,
        promptEn: translate(generated.prompt),
        id: sourceGroup + '-' + (index + 1) + '-' + (variant + 1),
        module: topic.module,
        group: topic.id,
        lesson: family.title,
        theory: family.theory
      };
    }))
  );
  const sessionQuestions = (window.CSCASessionQuestions || []).map(question => {
    const topic = topicLookup.get(question.group);
    if (!topic) throw new Error('Не найдена тема для задания: ' + question.id);
    return { ...question, module: topic.module };
  });
  const prototypeQuestions = (window.CSCAPrototypeQuestions || []).map(question => {
    const topic = topicLookup.get(question.group);
    if (!topic) throw new Error('Не найдена тема прототипа: ' + question.id);
    return { ...question, module: topic.module };
  });
  const questions = [...generatedQuestions, ...sessionQuestions, ...prototypeQuestions];

  // CSCA-Math-240.pdf, chronological order. See EXAM_REVIEW.md.
  const examOrders = [
    'SSIEQATEEEAIQAETQATEATQEAETAAETAATTETTATQEAAVZQP',
    'SSIQEATEEAEIQAAQAAATQIETAAEAETAAATETTTTQEAAVAZQP',
    'SSIEATEETQIQATQAAAEATQIAETAAEATAATTEATTTQIAVAZQP',
    'SSAIEATEAEEIQAQTQAAATQAIETAAQETAATTETTTAQEAVQZQP',
    'SSIEATEEEIAQATAQAAATQIEQTAAAEQTAATETTTTAQEAVQZQP',
  ];
  const examGroups = {
    S: 'sets', I: 'inequalities', E: 'elementary-functions', T: 'trig',
    Q: 'sequences', A: 'analytic-geometry', V: 'vectors', Z: 'complex-numbers', P: 'probability'
  };

  function createBalancedMockDeck(random = Math.random) {
    const order = examOrders[Math.floor(random() * examOrders.length)];
    const pools = new Map();
    const seen = new Set();
    const counts = new Map();
    const inequalityTypes = ['Квадратное неравенство', 'Рациональное неравенство',
      'Свойства строгих неравенств', 'Логарифмическое неравенство'];
    let inequality = 0;
    for (const q of [...generatedQuestions, ...prototypeQuestions]) {
      if (q.group === 'probability' && /среднее|дисперсия|нормального|медиана/i.test(q.lesson)) continue;
      if (!pools.has(q.group)) pools.set(q.group, []);
      pools.get(q.group).push(q);
    }
    return Array.from(order, (code, index) => {
      const group = examGroups[code];
      const preferred = code === 'I' ? inequalityTypes[inequality++] :
        index === 1 && order !== examOrders[4] ? 'Пересечение интервалов' : null;
      const available = pools.get(group).filter(q => !seen.has(q.promptEn));
      const exact = available.filter(q => q.lesson === preferred);
      const candidates = exact.length ? exact : available;
      const frequency = q => counts.get(q.lesson) || 0;
      const minimum = Math.min(...candidates.map(frequency));
      const choices = candidates.filter(q => frequency(q) === minimum);
      if (!choices.length) throw new Error('Недостаточно заданий по теме ' + group);
      const item = choices[Math.floor(random() * choices.length)];
      counts.set(item.lesson, minimum + 1);
      seen.add(item.promptEn);
      return item;
    });
  }

  window.CSCA = { modules, questions, createBalancedMockDeck };
})();
