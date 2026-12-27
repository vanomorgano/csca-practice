"""Build 3 original variants for each skill in the user-provided 20-question sample."""
from fractions import Fraction as F
from pathlib import Path
import json, math
ROOT = Path(__file__).resolve().parents[1]
items = []
pages = [8,8,8,9,9,9,9,10,10,10,11,11,11,11,12,12,12,13,13,13]

def num(x):
    if isinstance(x, F):
        x = str(x)
    return str(x).replace('-', '−')

def point(xs): return '(' + '; '.join(map(num, xs)) + ')'
def poly(terms):
    result = ''
    for coeff, var in terms:
        if not coeff: continue
        sign = ' − ' if coeff < 0 else ' + '
        body = ('' if abs(coeff) == 1 and var else num(abs(coeff))) + var
        result += (('−' if coeff < 0 else '') if not result else sign) + body
    return result or '0'
def shifted(x,b): return poly([(1,x),(b,'')])
def interval(a,b,lc=False,rc=False): return ('[' if lc else '(')+num(a)+'; '+num(b)+(']' if rc else ')')
def add(n,v,group,lesson,en,ru,opts,correct,theory,steps,params,difficulty='medium'):
    assert len(opts)==4 and len(set(opts))==4,(n,v,opts)
    # Rotate the correct position through A–D, independently of the question family.
    opts = [str(x) for x in opts]
    shift = (n+v)%4
    opts = opts[shift:]+opts[:shift]
    items.append(dict(id='sample-prototype-'+str(n)+'-'+str(v), prototype=True,
        inspiredBy=dict(number=n,page=pages[n-1]), parameters=params, group=group, lesson=lesson,
        difficulty=difficulty, prompt=ru,promptEn=en,promptRu=ru,options=opts,answer=str(correct),
        theory=theory,solution=steps))

for v,(a,b) in enumerate([(4,7),(-3,5),(5,-9)],1):
    f=poly([(a,'x'),(b,'')]); correct='y = ('+shifted('x',-b)+')/'+num(a)
    opts=[correct,'y = ('+shifted('x',b)+')/'+num(a),'y = ('+shifted('x',-a)+')/'+num(b),'y = '+poly([(a,'x'),(-b,'')])]
    add(1,v,'elementary-functions','Обратная линейная функция',f'Find the inverse function of y = {f}.',f'Найди функцию, обратную y = {f}.',opts,correct,
        ['Вырази x через y.','Поменяй названия x и y, затем проверь композицию.'],
        [f'Из y = {f} получаем y − ({num(b)}) = {num(a)}x.',f'x = (y − ({num(b)}))/{num(a)}. После переименования переменных: {correct}.',
         f'Подстановка обратной функции в исходную даёт {num(a)} · ((x − ({num(b)}))/{num(a)}) + ({num(b)}) = x.', 'Ловушка: при переносе свободного члена его знак меняется.'],dict(a=a,b=b), 'easy')
for v,(p,r,op) in enumerate([(-3,5,'≥'),(2,7,'≤'),(-4,-1,'>')],1):
    outside=interval('−∞',p)+' ∪ '+interval(r,'+∞',op=='≥',False)
    inside=interval(p,r,False,op=='≤')
    correct=inside if op=='≤' else outside
    opts=[correct, interval('−∞',p,False,True)+' ∪ '+interval(r,'+∞',True,False) if op!='≤' else interval(p,r,True,True),
          interval(p,r) if op!='≤' else interval('−∞',p)+' ∪ '+interval(r,'+∞'),
          interval('−∞',p)+' ∪ '+interval(r,'+∞',op!='≥',False) if op!='≤' else interval(p,r,False,False)]
    # For strict > the last distractor must include the forbidden numerator root.
    if op=='>': opts[3]=interval('−∞',p)+' ∪ '+interval(r,'+∞',True,False)
    expr=f'({shifted("x",-r)})/({shifted("x",-p)})'
    add(2,v,'inequalities','Рациональное неравенство',f'Solve {expr} {op} 0 over the real numbers.',f'Реши {expr} {op} 0 на множестве действительных чисел.',opts,correct,
        ['Исключи нули знаменателя.','Разбей числовую прямую нулями числителя и знаменателя, определи знаки дроби.'],
        [f'ОДЗ: x ≠ {num(p)}. Нуль числителя: x = {num(r)}.',f'Дробь положительна при x < {num(p)} и x > {num(r)}, отрицательна между этими точками.',f'Учитываем знак {op}. Получаем {correct}.', 'Нуль знаменателя всегда исключается, нуль числителя включается только при нестрогом неравенстве.'],dict(p=p,r=r,op=op))
for v,(p,q) in enumerate([([-2,4],[3,6]),([1,-3],[7,2]),([-4,-1],[2,3])],1):
    dx,dy=q[0]-p[0],q[1]-p[1]; d2=dx*dx+dy*dy; correct='√'+str(d2)
    add(3,v,'analytic-geometry','Расстояние между точками',f'Find the distance between P{point(p)} and Q{point(q)}.',f'Найди расстояние между P{point(p)} и Q{point(q)}.',[correct,str(d2),str(abs(dx)+abs(dy)),'√'+str(abs(dx)+abs(dy))],correct,
        ['Найди разности соответствующих координат.','Расстояние равно корню из суммы квадратов разностей.'],
        [f'Δx = {num(q[0])} − ({num(p[0])}) = {num(dx)}, Δy = {num(q[1])} − ({num(p[1])}) = {num(dy)}.',f'PQ² = ({num(dx)})² + ({num(dy)})² = {d2}.',f'PQ = {correct}. Это положительный корень, поскольку расстояние неотрицательно.', 'Ловушка: сумма модулей разностей обычно не равна расстоянию.'],dict(p=p,q=q),'easy')
for v,t in enumerate([2,4,7],1):
    correct = [f'a³ + {t} < b³ + {t}', f'c³ + {t} < d³ + {t}', f'(a + {t})³ < (b + {t})³'][v-1]
    explanation = [f'Функция x³ строго возрастает, значит a < b влечёт a³ < b³. Прибавление {t} сохраняет знак.', f'Из c < d следует c³ < d³, поскольку куб строго возрастает на всей числовой прямой. Прибавляем {t} к обеим частям.', f'Прибавляем {t} к a < b, затем применяем строго возрастающую функцию x³. Получаем (a + {t})³ < (b + {t})³.'][v-1]
    options=[correct,f'a² + {t} < b² + {t}',f'ac + {t} < bd + {t}',f'a − c + {t} < b − d + {t}']
    add(4,v,'inequalities','Свойства строгих неравенств',f'For real a < b and c < d, which inequality must hold for every such choice of a, b, c and d? (Use the constant {t} shown in the options.)',f'Для действительных a < b и c < d выбери неравенство, которое верно всегда. В вариантах используется константа {t}.',options,options[0],
        ['Отличай утверждение «всегда» от верного отдельного примера.','Строго возрастающая функция сохраняет знак сравнения.'],
        [explanation,
         f'Квадраты не сохраняют порядок отрицательных чисел: при a = −3, b = −2 имеем 9 + {t} > 4 + {t}.',
         'Для произведений a = −3, b = −2, c = −2, d = −1 дают ac = 6 > bd = 2.',
         'Для разностей a = 0, b = 1, c = 0, d = 10 дают a − c = 0 > b − d = −9. Константа не меняет ни один контрпример.'],dict(t=t), 'medium')
for v,c in enumerate([F(-2,3),F(1,5),F(-3,5)],1):
    correct=num(2*c*c-1);opts=list(map(num,[2*c*c-1,c*c-1,2*c-1,1-2*c*c]))
    add(5,v,'trig','Формула двойного угла',f'Given cos α = {num(c)}, find cos(2α).',f'Дано cos α = {num(c)}. Найди cos(2α).',opts,correct,
        ['Выбери формулу, в которой есть только известная функция.','cos(2α) = 2cos²α − 1.'],
        [f'cos²α = ({num(c)})² = {num(c*c)}.',f'cos(2α) = 2 · {num(c*c)} − 1 = {correct}.','Минус перед косинусом исчезает при возведении в квадрат. Четверть угла здесь не нужна.'],dict(c=[c.numerator,c.denominator]),'easy')
for v,(A,B,axis) in enumerate([(9,7,'x'),(16,33,'x'),(25,11,'y')],1):
    c=math.isqrt(A+B);correct=f'(±{c}; 0)' if axis=='x' else f'(0; ±{c})'
    expr=f'{axis}²/{A} − '+('y' if axis=='x' else 'x')+f'²/{B} = 1'
    add(6,v,'analytic-geometry','Фокусы гиперболы',f'Find the foci of the hyperbola {expr}.',f'Найди фокусы гиперболы {expr}.',[correct,f'(0; ±{c})' if axis=='x' else f'(±{c}; 0)',f'(±{c-1}; 0)',f'(0; ±{c-1})'],correct,
        ['Фокусы лежат на оси положительного квадратичного члена.','Для гиперболы c² = a² + b².'],
        [f'Положительный член содержит {axis}², значит фокусы лежат на оси {axis}.',f'c² = {A} + {B} = {A+B}, откуда c = {c}.',f'Координаты фокусов: {correct}.','Ловушка: разность квадратов полуосей используется для эллипса, а для гиперболы нужна сумма.'],dict(A=A,B=B,axis=axis))
for v,(a,b,n) in enumerate([(2,3,8),(3,-2,12),(4,1,9)],1):
    sn=a*n*n+b*n; prev=a*(n-1)**2+b*(n-1); ans=sn-prev; expr=poly([(a,'n²'),(b,'n')])
    add(7,v,'sequences','Член последовательности через суммы',f'The sum of the first n terms is Sₙ = {expr}. Find a{str(n).translate(str.maketrans("0123456789","₀₁₂₃₄₅₆₇₈₉"))}.',f'Сумма первых n членов равна Sₙ = {expr}. Найди член с номером {n}.',list(map(str,[ans,ans-a,ans+a,ans+2*a])),str(ans),
        ['Для n ≥ 2 член последовательности равен Sₙ − Sₙ₋₁.','Вычитай полные значения двух соседних сумм.'],
        [f'Искомый член равен S{n} − S{n-1}.',f'S{n} = {a} · {n}² + ({num(b)}) · {n} = {sn}. S{n-1} = {a} · {n-1}² + ({num(b)}) · {n-1} = {prev}.',f'a{n} = {sn} − {prev} = {ans}.','Нельзя просто подставить номер в формулу суммы: это даст сумму всех предыдущих членов.'],dict(a=a,b=b,n=n))
for v,(A,B,C,D) in enumerate([(3,-2,5,-7),(2,3,-4,5),(5,-3,1,8)],1):
    line=lambda a,b,c:poly([(a,'x'),(b,'y'),(c,'')])+' = 0'
    correct=line(2*A,2*B,D);opts=[correct,line(2*B,2*A,D),line(2*A,-2*B,D),line(A,2*B,D)]
    add(8,v,'analytic-geometry','Параллельность прямых',f'Which line is parallel to {line(A,B,C)}?',f'Какая прямая параллельна {line(A,B,C)}?',opts,correct,
        ['У параллельных прямых пропорциональны коэффициенты при x и y.','Проверь, что уравнения не задают одну и ту же прямую.'],
        [f'Коэффициенты нормали исходной прямой: ({num(A)}; {num(B)}).',f'У правильного варианта коэффициенты ({num(2*A)}; {num(2*B)}) ровно вдвое больше.',f'Свободный член {num(D)} не равен удвоенному {num(C)}, поэтому прямые различны.', 'Остальные варианты меняют отношение коэффициентов и наклон прямой.'],dict(A=A,B=B,C=C,D=D), 'easy')
for v,(c,quadrant,lower,upper,correct,wrong) in enumerate([(F(-2,3),3,'π','3π/2','√30/6','√6/6'),(F(1,3),4,'3π/2','2π','√3/3','√6/3'),(F(-1,3),2,'π/2','π','√6/3','√3/3')],1):
    add(9,v,'trig','Знак функции половинного угла',f'If cos α = {num(c)} and {lower} < α < {upper}, find sin(α/2).',f'Если cos α = {num(c)} и {lower} < α < {upper}, найди sin(α/2).',[correct,'−'+correct,'±'+correct,wrong],correct,
        ['Сначала определи четверть половинного угла.','Используй sin²(α/2) = (1 − cos α)/2 и выбери знак корня.'],
        [f'Из {lower} < α < {upper} следует 0 < α/2 < π. Значит синус половинного угла положителен.',f'sin²(α/2) = (1 − ({num(c)}))/2 = {num((1-c)/2)}.',f'Берём положительный корень и упрощаем: sin(α/2) = {correct}.','Ловушка: знак синуса самого α не определяет знак синуса α/2.'],dict(c=[c.numerator,c.denominator],quadrant=quadrant))
for v,(m,d) in enumerate([(3,6),(7,3),(2,8)],1):
    phase=F(1,2)+F(1,d)
    phase_text=num(phase.numerator)+'π/'+str(phase.denominator)
    correct='{x ∈ ℝ | x ≠ kπ + '+phase_text+', k ∈ ℤ}'
    opts=[correct,'{x ∈ ℝ | x ≠ kπ + π/'+str(d)+', k ∈ ℤ}','{x ∈ ℝ | x ≠ 2kπ + '+phase_text+', k ∈ ℤ}','{x ∈ ℝ | x ≠ 2kπ + π/'+str(d)+', k ∈ ℤ}']
    add(10,v,'trig','Область определения тангенса',f'Find the domain of y = {m}tan(x − π/{d}).',f'Найди область определения y = {m}tan(x − π/{d}).',opts,correct,
        ['Исключи нули косинуса в знаменателе тангенса.','Период запрещённых значений аргумента равен π.'],
        [f'Нужно исключить x − π/{d} = π/2 + kπ.',f'Переносим сдвиг: x = kπ + {phase_text}, k ∈ ℤ.',f'Итак, область определения: {correct}.',f'Множитель {m} не влияет на область определения. Шаг 2π пропустил бы половину запрещённых точек.'],dict(m=m,d=d))
for v,start in enumerate([3,4,5],1):
    seq=[F(start)];
    for _ in range(4):seq.append(1+1/seq[-1])
    correct=num(seq[3]);opts=list(map(num,[seq[3],seq[1],seq[2],seq[4]]))
    add(11,v,'sequences','Рекуррентная последовательность',f'A sequence satisfies a₁ = {start} and aₙ = 1 + 1/aₙ₋₁ for n ≥ 2. Find a₄.',f'Последовательность задана a₁ = {start}, aₙ = 1 + 1/aₙ₋₁ при n ≥ 2. Найди a₄.',opts,correct,
        ['Вычисляй члены последовательно.','При делении на дробь умножай на обратную дробь.'],
        [f'a₂ = 1 + 1/{start} = {num(seq[1])}.',f'a₃ = 1 + 1/({num(seq[1])}) = {num(seq[2])}.',f'a₄ = 1 + 1/({num(seq[2])}) = {correct}.','Считай переходы: от первого до четвёртого члена требуется три вычисления.'],dict(start=start))
for v,(base,k,op) in enumerate([(3,6,'<'),(5,8,'≤'),(2,4,'>')],1):
    correct=interval(k-1,k,op=='≤',False) if op!='>' else interval('−∞',k-1)
    opts=[correct,interval('−∞',k),interval(k-1,'+∞'),interval(k-1,k,False,True) if op!='>' else interval(k-1,k)]
    expr='log'+str(base).translate(str.maketrans('0123456789','₀₁₂₃₄₅₆₇₈₉'))+f'({k} − x)'
    add(12,v,'inequalities','Логарифмическое неравенство',f'Solve {expr} {op} 0.',f'Реши {expr} {op} 0.',opts,correct,
        ['Аргумент логарифма должен быть строго положительным.','При основании больше 1 логарифм возрастает и равен нулю при аргументе 1.'],
        [f'ОДЗ: {k} − x > 0, то есть x < {k}.',f'Так как {base} > 1, условие равносильно {k} − x {op} 1 при соблюдении ОДЗ.',f'С учётом ОДЗ получаем {correct}.','Нуль аргумента не включается даже при нестрогом неравенстве.'],dict(base=base,k=k,op=op))
for v,(a,b,c,d,t) in enumerate([(3,-2,2,5,7),(4,1,3,-2,-7),(2,5,-3,4,1)],1):
    x=F(t-b,a);ans=c*x+d
    add(13,v,'elementary-functions','Подстановка в аргумент функции',f'If f({poly([(a,"x"),(b,"")])}) = {poly([(c,"x"),(d,"")])}, find f({num(t)}).',f'Если f({poly([(a,"x"),(b,"")])}) = {poly([(c,"x"),(d,"")])}, найди f({num(t)}).',list(map(num,[ans,c*t+d,ans-c,ans+c])),num(ans),
        ['Приравняй внутренний аргумент нужному значению.','Полученное x подставь в правую часть равенства.'],
        [f'Решаем {poly([(a,"x"),(b,"")])} = {num(t)}. Получаем x = {num(x)}.',f'f({num(t)}) = {num(c)} · ({num(x)}) + ({num(d)}) = {num(ans)}.', 'Ловушка: требуемое значение аргумента и вспомогательная переменная x — разные величины.'],dict(a=a,b=b,c=c,d=d,t=t),'easy')
for v,(u,w,e) in enumerate([(1.4,1.7,0.3),(2.3,2.8,0.6),(1.2,1.9,0.8)],1):
    tuples=[(u,e,w,e,'<'),(u,-e,w,-e,'<'),(.4,e,.4,e+1,'<'),(w,-e-1,w,-e,'>')]
    opts=[f'({a})^({num(b)}) {op} ({c})^({num(d)})' for a,b,c,d,op in tuples]
    add(14,v,'elementary-functions','Сравнение степеней',f'Which of the following inequalities is true? Use the positive real bases shown in the options (the positive exponent is {e}).',f'Какое из неравенств верно? Все основания положительны, положительный показатель в вариантах равен {e}.',opts,opts[0],
        ['Для положительного показателя степень возрастает с положительным основанием.','При основании больше 1 степень возрастает с показателем, при основании между 0 и 1 убывает.'],
        [f'При {e} > 0 функция x^{e} строго возрастает для x > 0. Поэтому ({u})^({e}) < ({w})^({e}).',f'При показателе −{e} возрастание основания уменьшает результат, так что второй вариант неверен.', 'При основании 0.4 увеличение показателя уменьшает значение: третий вариант имеет неверный знак.',f'Основание {w} больше 1. Показатель {num(-e-1)} меньше {num(-e)}, поэтому последний вариант тоже неверен.'],dict(comparisons=tuples))
for v,(a,b,m) in enumerate([([2,-3],[-1,4],3),([-2,1],[5,-4],2),([1,4],[-3,2],-2)],1):
    ans=[m*a[i]+b[i] for i in range(2)];opts=[point(ans),point([a[i]+b[i] for i in range(2)]),point([m*(a[i]+b[i]) for i in range(2)]),point([b[i]-m*a[i] for i in range(2)])]
    add(15,v,'vectors','Линейная комбинация векторов',f'For vectors a = {point(a)} and b = {point(b)}, find ({num(m)})a + b.',f'Для векторов a = {point(a)} и b = {point(b)} найди ({num(m)})a + b.',opts,point(ans),
        ['Умножь каждую координату a на коэффициент.','Сложи соответствующие координаты двух векторов.'],
        [f'({num(m)})a = {point([m*x for x in a])}.',f'Прибавляем b = {point(b)} покоординатно, получаем {point(ans)}.', 'Множитель относится только к a. Не умножай весь вектор b на тот же коэффициент.'],dict(a=a,b=b,m=m),'easy')
for v,(black,white) in enumerate([(4,3),(5,2),(4,2)],1):
    total=math.comb(black+white,2); good=math.comb(black,2)+math.comb(white,2); ans=F(good,total)
    add(16,v,'probability','Два шара одного цвета',f'A bag contains {black} black balls and {white} white balls, identical apart from color. Two balls are chosen uniformly without replacement. What is the probability that they have the same color?',f'В мешке {black} чёрных и {white} белых шаров, одинаковых кроме цвета. Равновероятно выбирают два шара без возвращения. Какова вероятность одинакового цвета?',list(map(num,[ans,1-ans,F(1,2),F(1,total)])),num(ans),
        ['Все неупорядоченные пары шаров равновероятны.','Сложи количества пар каждого цвета и раздели на количество всех пар.'],
        [f'Всего пар C({black+white}, 2) = {total}.',f'Одноцветных пар C({black}, 2) + C({white}, 2) = {math.comb(black,2)} + {math.comb(white,2)} = {good}.',f'Вероятность {good}/{total} = {num(ans)}.','Шары не возвращают в мешок. При последовательном подсчёте знаменатель второго выбора уменьшается на 1.'],dict(black=black,white=white))
for v,(A,B,axis,e) in enumerate([(20,4,'x','2√5/5'),(25,9,'x','4/5'),(13,4,'y','3√13/13')],1):
    b=math.isqrt(B);vertex=point([0,b] if axis=='x' else [b,0])
    eq=lambda a,b:f'x²/{a} + y²/{b} = 1'
    correct=eq(A,B) if axis=='x' else eq(B,A)
    opts=[correct,eq(B,A) if axis=='x' else eq(A,B),eq(A-B,B) if axis=='x' else eq(B,A-B),eq(A+B,B) if axis=='x' else eq(B,A+B)]
    add(17,v,'analytic-geometry','Эллипс по вершине и эксцентриситету',f'An ellipse is centered at the origin, has foci on the {axis}-axis, a vertex at {vertex}, and eccentricity {e}. Which equation represents it?',f'Эллипс имеет центр в начале координат, фокусы на оси {axis}, вершину {vertex} и эксцентриситет {e}. Найди уравнение.',opts,correct,
        ['Из вершины на малой оси найди малую полуось b.','Используй e² = 1 − b²/a², чтобы найти большую полуось.'],
        [f'Вершина {vertex} даёт малую полуось b = {b}, значит b² = {B}.',f'e² = {num(F(A-B,A))}. Из b²/a² = 1 − e² = {num(F(B,A))} получаем a² = {A}.',f'Большой знаменатель стоит под {axis}². Поэтому {correct}.','Ловушка: положение фокусов определяет большую ось. Не переставляй знаменатели.'],dict(A=A,B=B,axis=axis))
for v,(u,vv,wre,wim) in enumerate([(1,-1,4,6),(2,-1,5,10),(1,2,-2,11)],1):
    square=complex(u,vv)**2; z=complex(wre,wim)/square;r=F(z.real).limit_denominator();im=F(z.imag).limit_denominator()
    fmt=lambda re,im: num(re)+(' − ' if im<0 else ' + ')+num(abs(im))+'i'
    correct=fmt(r,im);opts=[correct,fmt(r,-im),fmt(-r,im),fmt(-r,-im)]
    factor=fmt(F(u),F(vv));rhs=fmt(F(wre),F(wim));den=int(square.real**2+square.imag**2)
    add(18,v,'complex-numbers','Комплексное линейное уравнение',f'Let i² = −1. A complex number z satisfies ({factor})²z = {rhs}. Find z.',f'Пусть i² = −1. Комплексное число z удовлетворяет ({factor})²z = {rhs}. Найди z.',opts,correct,
        ['Раскрой квадрат комплексного коэффициента, используя i² = −1.','Раздели на коэффициент, умножив числитель и знаменатель на сопряжённое число.'],
        [f'Квадрат коэффициента равен {fmt(F(int(square.real)),F(int(square.imag)))}.',f'z = ({rhs})/({fmt(F(int(square.real)),F(int(square.imag)))}) = {correct}.',f'При умножении на сопряжённое знаменатель равен {den}.',f'Проверка умножением: ({fmt(F(int(square.real)),F(int(square.imag)))}) · ({correct}) = {rhs}.'],dict(u=u,v=vv,wre=wre,wim=wim))
for v,(r,s,d,L,R) in enumerate([(-1,2,4,-2,3),(-2,1,-3,-3,2),(-1,3,2,-2,4)],1):
    B=-3*(r+s);C=6*r*s;f=lambda x:2*x**3+B*x*x+C*x+d;vals=[f(x) for x in [L,r,s,R]];ans=max(vals)
    assert len(set(vals))==4,vals
    expr=poly([(2,'x³'),(B,'x²'),(C,'x'),(d,'')])
    add(19,v,'calculus','Наибольшее значение на отрезке',f'Find the maximum value of f(x) = {expr} on [{num(L)}, {num(R)}].',f'Найди наибольшее значение f(x) = {expr} на [{num(L)}; {num(R)}].',list(map(num,vals)),num(ans),
        ['Найди нули производной внутри отрезка.','Вычисли функцию в критических точках и на обоих концах, затем сравни значения.'],
        [f'f′(x) = {poly([(6,"x²"),(2*B,"x"),(C,"")])} = 6({shifted("x",-r)})({shifted("x",-s)}).',f'Критические точки x = {num(r)} и x = {num(s)} лежат в заданном отрезке.', '; '.join(f'f({num(x)}) = {num(f(x))}' for x in [L,r,s,R])+'.',f'Наибольшее значение равно {num(ans)}. Проверять только концы отрезка недостаточно.'],dict(B=B,C=C,d=d,L=L,R=R))
for v,(n1,n2,k1,k2,answer,other) in enumerate([([1,2,2],[2,1,2],-3,5,'arccos(8/9)','arccos(1/9)'),([1,-1,2],[2,2,1],4,-2,'arccos(√6/9)','arccos(√6/3)'),([1,1,-1],[2,-1,1],-5,7,'π/2','π/4')],1):
    eq=lambda ns,k:poly(list(zip(ns,['x','y','z']))+[(k,'')])+' = 0';dot=sum(a*b for a,b in zip(n1,n2));len1=sum(a*a for a in n1);len2=sum(a*a for a in n2)
    opts=[answer,'π − '+answer if answer!='π/2' else 'π/3',other,'0']
    add(20,v,'space-coordinates','Угол между плоскостями',f'Find the smaller angle between the planes {eq(n1,k1)} and {eq(n2,k2)}.',f'Найди меньший угол между плоскостями {eq(n1,k1)} и {eq(n2,k2)}.',opts,answer,
        ['Возьми нормали из коэффициентов при x, y, z.','Для меньшего угла cos φ = |n₁ · n₂|/(|n₁| · |n₂|).'],
        [f'Нормали n₁ = {point(n1)}, n₂ = {point(n2)}. Их скалярное произведение равно {dot}.',f'Квадраты длин нормалей: {len1} и {len2}. Поэтому cos φ = {abs(dot)}/√{len1*len2}.',f'Искомый угол φ = {answer}.','Свободные члены уравнений не влияют на угол. Модуль скалярного произведения выбирает меньший угол.'],dict(n1=n1,n2=n2,k1=k1,k2=k2))

assert len(items)==60
# Retain the ID of the previously drafted local prototype as one of the 60.
next(x for x in items if x['id']=='sample-prototype-7-1')['id']='past-author-prototype-1'
output='// Original practice questions inspired by the skills in the user-provided CSCA sample.\n// Generated by tools/build-sample-prototypes.py.\nwindow.CSCAPrototypeQuestions = '+json.dumps(items,ensure_ascii=False,indent=2)+';\n'
(ROOT/'sample-prototypes.js').write_text(output)
print('Built',len(items),'questions')
