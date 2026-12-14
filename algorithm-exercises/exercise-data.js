const BLANK = '［ア］';

const instruction = (text, run, type = 'process') => ({ text, run, type });
const write = (text, update, next) => instruction(text, (state, choice, line) => {
  update(state, choice);
  return { next: next ?? line + 1, message: '代入・更新を行いました。' };
});
const test = (text, yes, no, condition) => ({
  ...instruction(text, (state, choice) => {
    const result = condition(state, choice);
    return { next: result ? yes : no, message: `条件は${result ? '真' : '偽'}です。` };
  }, 'decision'), yes, no
});
const go = (text, next) => ({
  ...instruction(text, (_, __, line) => ({ next, message: next < line ? '繰り返しの判定に戻ります。' : '指定された行へ進みます。' }), 'jump'), next
});
const end = (text, result) => instruction(text, state => ({ next: null, message: `出力は ${result(state)} です。` }), 'end');
const option = (label, run) => ({ label, run });

const exercises = [
  {
    id: 'max', name: '最大値探索', title: '配列から最大値を見つける', level: '基礎', array: true,
    prompt: '5日分の昼の気温から、最も高かった気温を求めます。Temp[i] と、ここまでの最大値 high を比べます。',
    variables: ['Temp', 'high', 'i'], answer: 1,
    code: { 3: 'i < 5 の間、繰り返す：', 4: `  もし ${BLANK} ならば：`, 5: '    high ← Temp[i]', 6: '  i ← i + 1', 7: '繰り返しの終わり' },
    options: [option('Temp[i] < high', s => s.Temp[s.i] < s.high), option('Temp[i] > high', s => s.Temp[s.i] > s.high), option('Temp[0] > high', s => s.Temp[0] > s.high), option('i > high', s => s.i > s.high)],
    hint: '配列の何番目かを表す i と、実際の気温 Temp[i] を区別しましょう。',
    explanation: '現在の気温が high より高いときにだけ更新します。Temp[0] は最初の値を指し続けます。',
    lines: [
      write('Temp ← [18, 23, 19, 26, 22]', s => { s.Temp = [18, 23, 19, 26, 22]; }),
      write('high ← Temp[0]、i ← 1', s => { s.high = s.Temp[0]; s.i = 1; }),
      test('i < 5 なら 04 へ、それ以外は 08 へ', 3, 7, s => s.i < 5),
      test(`${BLANK} なら 05 へ、それ以外は 06 へ`, 4, 5, (s, choice) => choice(s)),
      write('high ← Temp[i]', s => { s.high = s.Temp[s.i]; }),
      write('i ← i + 1', s => { s.i += 1; }),
      go('03 に戻る', 2),
      end('表示する(high)', s => s.high)
    ]
  },
  {
    id: 'linear', name: '線形探索', title: '先頭から目当ての番号を探す', level: '基礎', array: true,
    prompt: 'ロッカー番号の配列から、最初に 12 が現れる位置を求めます。見つからない場合の出力は −1 です。',
    variables: ['No', 'i', 'pos'], answer: 0,
    code: { 3: 'i < 5 の間、繰り返す：', 4: `  もし ${BLANK} ならば：`, 5: '    pos ← i', 6: '    繰り返しを抜ける', 7: '  i ← i + 1', 8: '繰り返しの終わり' },
    options: [option('No[i] = 12', s => s.No[s.i] === 12), option('i = 12', s => s.i === 12), option('No[0] = 12', s => s.No[0] === 12), option('No[i] ≠ 12', s => s.No[s.i] !== 12)],
    hint: '位置 i と、その位置に入っている No[i] のどちらを 12 と比べるかを考えましょう。',
    explanation: '各位置の No[i] と 12 を比較し、一致したら i を記録して終了します。',
    lines: [
      write('No ← [21, 7, 12, 4, 12]', s => { s.No = [21, 7, 12, 4, 12]; }),
      write('i ← 0、pos ← −1', s => { s.i = 0; s.pos = -1; }),
      test('i < 5 なら 04 へ、それ以外は 09 へ', 3, 8, s => s.i < 5),
      test(`${BLANK} なら 05 へ、それ以外は 07 へ`, 4, 6, (s, choice) => choice(s)),
      write('pos ← i', s => { s.pos = s.i; }),
      go('09 へ進む', 8),
      write('i ← i + 1', s => { s.i += 1; }),
      go('03 に戻る', 2),
      end('表示する(pos)', s => s.pos)
    ]
  },
  {
    id: 'sort', name: 'バブルソート', title: '隣り合う値を比べて並べ替える', level: '標準', array: true,
    prompt: '配列 A を小さい順に整列します。左から順に隣り合う値を比べ、一巡するたびに右端を比較の範囲から外します。',
    variables: ['A', 'right', 'j'], answer: 2,
    code: { 2: 'right > 0 の間、繰り返す：', 3: '  j ← 0', 4: '  j < right の間、繰り返す：', 5: `    もし ${BLANK} ならば：`, 6: '      A[j] と A[j + 1] を交換する', 7: '    j ← j + 1', 8: '  内側の繰り返しの終わり', 9: '  right ← right − 1', 10: '外側の繰り返しの終わり' },
    options: [option('A[j] < A[j + 1]', s => s.A[s.j] < s.A[s.j + 1]), option('A[j] = A[j + 1]', s => s.A[s.j] === s.A[s.j + 1]), option('A[j] > A[j + 1]', s => s.A[s.j] > s.A[s.j + 1]), option('A[j] > A[0]', s => s.A[s.j] > s.A[0])],
    hint: '最初に [8, 3] を比較します。小さい値を左に置くには、どんなときに交換しますか。',
    explanation: '左の A[j] の方が大きいときに入れ替えます。一巡すると比較範囲の最大値が右端に移ります。',
    lines: [
      write('A ← [8, 3, 6, 2]、right ← 3', s => { s.A = [8, 3, 6, 2]; s.right = 3; }),
      test('right > 0 なら 03 へ、それ以外は 11 へ', 2, 10, s => s.right > 0),
      write('j ← 0', s => { s.j = 0; }),
      test('j < right なら 05 へ、それ以外は 09 へ', 4, 8, s => s.j < s.right),
      test(`${BLANK} なら 06 へ、それ以外は 07 へ`, 5, 6, (s, choice) => choice(s)),
      write('A[j] と A[j + 1] を交換する', s => { [s.A[s.j], s.A[s.j + 1]] = [s.A[s.j + 1], s.A[s.j]]; }),
      write('j ← j + 1', s => { s.j += 1; }),
      go('04 に戻る', 3),
      write('right ← right − 1', s => { s.right -= 1; }),
      go('02 に戻る', 1),
      end('表示する(A)', s => s.A.join('、'))
    ]
  },
  {
    id: 'mod', name: '分岐と余り', title: '端数なく袋に分けられるかを判定する', level: '基礎',
    prompt: '24枚のカードを、1袋に4枚ずつ入れます。余りがなければ「すべて入る」と表示します。mod は割った余りを求める演算です。',
    variables: ['n', 'r'], answer: 1,
    code: { 3: `もし ${BLANK} ならば：`, 4: '  表示する「すべて入る」', 5: 'それ以外なら、表示する「カードが余る」' },
    options: [option('r = 4', s => s.r === 4), option('r = 0', s => s.r === 0), option('n = 0', s => s.n === 0), option('r > 0', s => s.r > 0)],
    hint: '式に使うのは全体の枚数 n と、余り r のどちらでしょうか。',
    explanation: '余り r が 0 のときに、4枚ずつ端数なく分けられます。',
    lines: [
      write('n ← 24', s => { s.n = 24; }), write('r ← n mod 4', s => { s.r = s.n % 4; }),
      test(`${BLANK} なら 04 へ、それ以外は 05 へ`, 3, 4, (s, choice) => choice(s)),
      end('表示する「すべて入る」', () => '「すべて入る」'), end('表示する「カードが余る」', () => '「カードが余る」')
    ]
  },
  {
    id: 'binary', name: '二分探索', title: '候補を半分ずつに絞って探す', level: '応用', array: true,
    prompt: '昇順に並んだ配列 A から 31 を探します。中央の値が 31 より小さかったとき、次の探索範囲をどう変えるか考えましょう。',
    variables: ['A', 'left', 'right', 'mid'], answer: 3,
    options: [option('right ← mid − 1', s => { s.right = s.mid - 1; }), option('left ← mid − 1', s => { s.left = s.mid - 1; }), option('right ← mid + 1', s => { s.right = s.mid + 1; }), option('left ← mid + 1', s => { s.left = s.mid + 1; })],
    hint: '最初の中央は 17 です。31 があるのは、中央より左と右のどちらですか。',
    explanation: '中央より右だけを残すので、右端を変えず、左端を中央の次の位置に移します。',
    lines: [
      write('A ← [4, 9, 17, 24, 31, 39]、left ← 0、right ← 5', s => { s.A = [4, 9, 17, 24, 31, 39]; s.left = 0; s.right = 5; }),
      test('left ≤ right なら 03 へ、それ以外は 10 へ', 2, 9, s => s.left <= s.right),
      write('mid ← (left + right) ÷ 2 の小数点以下を切り捨てた値', s => { s.mid = Math.floor((s.left + s.right) / 2); }),
      test('A[mid] = 31 なら 09 へ、それ以外は 05 へ', 8, 4, s => s.A[s.mid] === 31),
      test('A[mid] < 31 なら 06 へ、それ以外は 07 へ', 5, 6, s => s.A[s.mid] < 31),
      write(BLANK, (s, choice) => choice(s), 7),
      write('right ← mid − 1', s => { s.right = s.mid - 1; }),
      go('02 に戻る', 1),
      end('表示する(mid)', s => s.mid), end('表示する「見つからない」', () => '「見つからない」')
    ]
  },
  {
    id: 'shipping', name: '図 / 条件分岐', title: '送料無料になる条件を考える', level: '基礎', diagram: true,
    prompt: '工作材料を注文します。合計が1,500円以上なら送料は0円、そのほかは200円です。ひし形に入る条件を選びましょう。',
    variables: ['sum', 'fee'], answer: 2,
    options: [option('sum < 1500', s => s.sum < 1500), option('sum > 1500', s => s.sum > 1500), option('sum ≥ 1500', s => s.sum >= 1500), option('sum = 0', s => s.sum === 0)],
    hint: '「1,500円以上」に、ちょうど1,500円が含まれるか確かめましょう。',
    explanation: '「以上」は境目の値を含みます。sum が 1500 と等しい場合にも真になります。',
    lines: [
      write('sum ← 1500、fee ← 200', s => { s.sum = 1500; s.fee = 200; }),
      test(BLANK, 2, 3, (s, choice) => choice(s)),
      write('fee ← 0', s => { s.fee = 0; }), end('表示する(fee)', s => `${s.fee}円`)
    ]
  },
  {
    id: 'sum', name: '図 / 繰り返し', title: '1から5までの整数を足す', level: '基礎', diagram: true,
    prompt: '変数 total に 1、2、3、4、5 を順に足します。5を足した後に繰り返しを終える条件を選びましょう。',
    variables: ['i', 'total'], answer: 0,
    options: [option('i ≤ 5', s => s.i <= 5), option('i < 5', s => s.i < 5), option('i ≥ 5', s => s.i >= 5), option('total < 5', s => s.total < 5)],
    hint: 'i が 5 のときに足し算をするので、判定が真になる式が必要です。',
    explanation: 'i が 5 のときも繰り返し、i が 6 になると判定が偽になります。',
    lines: [
      write('i ← 1、total ← 0', s => { s.i = 1; s.total = 0; }),
      test(BLANK, 2, 5, (s, choice) => choice(s)),
      write('total ← total + i', s => { s.total += s.i; }), write('i ← i + 1', s => { s.i += 1; }),
      go('判定に戻る', 1), end('表示する(total)', s => s.total)
    ]
  },
  {
    id: 'gcd', name: '図 / 最大公約数', title: '余りを使って最大公約数を求める', level: '応用', diagram: true,
    prompt: '30と18の最大公約数を求めます。a を b で割った余り r を求め、a に元の b を、b に r を入れる処理を繰り返します。',
    variables: ['a', 'b', 'r'], answer: 1,
    options: [option('a ≠ 0', s => s.a !== 0), option('b ≠ 0', s => s.b !== 0), option('b = 0', s => s.b === 0), option('a < b', s => s.a < s.b)],
    hint: '繰り返しの中で割る数は b です。割り算を続けられるのはどの条件でしょうか。',
    explanation: 'b が 0 になると余りを計算できません。その時点の a が最大公約数です。',
    lines: [
      write('a ← 30、b ← 18', s => { s.a = 30; s.b = 18; }),
      test(BLANK, 2, 5, (s, choice) => choice(s)),
      write('r ← a mod b', s => { if (s.b === 0) throw new RangeError('b が 0 のため、余りを求められません。'); s.r = s.a % s.b; }),
      write('a ← b、b ← r', s => { s.a = s.b; s.b = s.r; }),
      go('判定に戻る', 1), end('表示する(a)', s => s.a)
    ]
  },
  {
    id: 'count', name: '図 / 条件を満たす件数', title: '10分以上の日を数える', level: '標準', diagram: true, array: true,
    prompt: '5日間の読書時間（分）が配列 Time に入っています。10分以上読んだ日だけ count を1増やします。',
    variables: ['Time', 'i', 'count'], answer: 3,
    options: [option('i ≥ 10', s => s.i >= 10), option('Time[i] > 10', s => s.Time[s.i] > 10), option('Time[i] ≤ 10', s => s.Time[s.i] <= 10), option('Time[i] ≥ 10', s => s.Time[s.i] >= 10)],
    hint: '配列にはちょうど10分の日もあります。添字の i と読書時間 Time[i] を区別しましょう。',
    explanation: 'Time[i] がその日の読書時間です。「10分以上」なので、ちょうど10分の日も数えます。',
    lines: [
      write('Time ← [10, 6, 14, 10, 8]、i ← 0、count ← 0', s => { s.Time = [10, 6, 14, 10, 8]; s.i = 0; s.count = 0; }),
      test('i < 5', 2, 6, s => s.i < 5),
      test(BLANK, 3, 4, (s, choice) => choice(s)),
      write('count ← count + 1', s => { s.count += 1; }), write('i ← i + 1', s => { s.i += 1; }),
      go('配列の範囲の判定に戻る', 1), end('表示する(count)', s => s.count)
    ]
  },
  {
    id: 'coins', name: '図 / 貪欲法', title: '額面の大きい硬貨から使う', level: '応用', diagram: true, array: true,
    prompt: '280円を100円・50円・10円の硬貨で支払います。額面の大きい順に、残額を超えない限り同じ硬貨を使います。',
    variables: ['Coin', 'remain', 'i', 'used'], answer: 2,
    options: [option('remain > Coin[i]', s => s.remain > s.Coin[s.i]), option('remain ≤ Coin[i]', s => s.remain <= s.Coin[s.i]), option('remain ≥ Coin[i]', s => s.remain >= s.Coin[s.i]), option('remain = 0', s => s.remain === 0)],
    hint: '残額が10円で額面も10円のとき、その硬貨を使えるか考えましょう。',
    explanation: '残額が額面以上なら、その硬貨を1枚使って残額を減らせます。等しいときはその1枚で支払い終えます。',
    lines: [
      write('Coin ← [100, 50, 10]、remain ← 280、i ← 0、used ← 0', s => { s.Coin = [100, 50, 10]; s.remain = 280; s.i = 0; s.used = 0; }),
      test('i < 3', 2, 7, s => s.i < 3),
      test(BLANK, 3, 5, (s, choice) => choice(s)),
      write('remain ← remain − Coin[i]、used ← used + 1', s => { s.remain -= s.Coin[s.i]; s.used += 1; }),
      go('額面の判定に戻る', 2), write('i ← i + 1', s => { s.i += 1; }),
      go('硬貨の種類の判定に戻る', 1), end('表示する(used, remain)', s => `${s.used}枚、残額${s.remain}円`)
    ]
  }
];
